import { Router, Response } from "express";
import { body, query, validationResult } from "express-validator";
import multer from "multer";
import path from "path";
import fs from "fs";
import { prisma } from "../lib/prisma";
import { authenticate, requireTipo, AuthRequest } from "../middlewares/auth.middleware";
import { sendPush } from "../lib/push";

const router = Router();

// ─── MULTER ───────────────────────────────────────────────────────────────────

const uploadDir = path.join(__dirname, "..", "..", "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${Date.now()}-${Math.random().toString(36).substring(2, 9)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const permitidos = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"];
    cb(null, permitidos.includes(file.mimetype));
  },
});

// ─── POST /api/anuncios ───────────────────────────────────────────────────────
// CORRETOR/IMOBILIARIA publica um imóvel

router.post(
  "/",
  authenticate,
  requireTipo("CORRETOR", "IMOBILIARIA"),
  upload.array("midias", 15),
  [
    body("solicitacaoId").notEmpty().withMessage("ID da solicitação é obrigatório"),
    body("valor").isFloat({ min: 1 }).withMessage("Valor deve ser maior que 0"),
    body("comissao").isFloat({ min: 0, max: 100 }).withMessage("Comissão deve ser entre 0 e 100%"),
    body("descricao").optional().trim(),
    body("usarMidiasDono").optional().isBoolean(),
  ],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { solicitacaoId, valor, comissao, descricao, usarMidiasDono } = req.body;
    const corretorId = req.user!.userId;

    try {
      const solicitacao = await prisma.solicitacao.findUnique({
        where: { id: solicitacaoId },
        include: { midias: { orderBy: { ordem: "asc" } } },
      });

      if (!solicitacao) {
        return res.status(404).json({ error: "Solicitação não encontrada" });
      }

      if (["CANCELADA", "VENDIDA"].includes(solicitacao.status)) {
        return res.status(400).json({ error: "Solicitação não disponível para anúncios" });
      }

      // Corretor precisa ter proposta ACEITA pelo dono
      const propostaAceita = await prisma.proposta.findFirst({
        where: { solicitacaoId, corretorId, status: "ACEITA" },
      });
      if (!propostaAceita) {
        return res.status(403).json({
          error: "Você precisa ter uma proposta aceita pelo dono para criar um anúncio",
        });
      }

      if (parseFloat(valor) < solicitacao.valorMinimo) {
        return res.status(400).json({
          error: `Valor mínimo do dono é ${solicitacao.valorMinimo.toLocaleString("pt-BR", {
            style: "currency", currency: "BRL",
          })}`,
        });
      }

      // Verifica se o corretor já tem um anúncio ativo para esta solicitação
      const existente = await prisma.anuncio.findFirst({
        where: { solicitacaoId, corretorId, status: { in: ["ATIVO", "PAUSADO"] } },
      });
      if (existente) {
        return res.status(409).json({ error: "Você já tem um anúncio ativo para este imóvel" });
      }

      const anuncio = await prisma.anuncio.create({
        data: {
          solicitacaoId,
          corretorId,
          valor: parseFloat(valor),
          comissao: parseFloat(comissao),
          descricao: descricao || null,
          status: "ATIVO",
        },
      });

      const arquivos = req.files as Express.Multer.File[];
      const usarDono = usarMidiasDono === "true" || usarMidiasDono === true;

      if (arquivos?.length) {
        // Mídias próprias do corretor
        await prisma.midia.createMany({
          data: arquivos.map((f, i) => ({
            anuncioId: anuncio.id,
            url: `/uploads/${f.filename}`,
            tipo: f.mimetype.startsWith("video") ? "video" : "image",
            ordem: i,
          })),
        });
      } else if (usarDono && solicitacao.midias.length > 0) {
        // Reutiliza mídias do dono (cria cópias vinculadas ao anúncio)
        await prisma.midia.createMany({
          data: solicitacao.midias.map((m, i) => ({
            anuncioId: anuncio.id,
            url: m.url,
            tipo: m.tipo,
            ordem: i,
          })),
        });
      }

      // Atualiza status da solicitação para ATIVA se ainda não estava
      if (solicitacao.status !== "ATIVA") {
        await prisma.solicitacao.update({
          where: { id: solicitacaoId },
          data: { status: "ATIVA" },
        });
      }

      const resultado = await prisma.anuncio.findUnique({
        where: { id: anuncio.id },
        include: {
          midias: { orderBy: { ordem: "asc" } },
          solicitacao: {
            select: {
              id: true, titulo: true, tipo: true, finalidade: true,
              endereco: true, cidade: true, estado: true,
              area: true, quartos: true, banheiros: true, vagas: true,
              valorMinimo: true,
            },
          },
        },
      });

      return res.status(201).json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao criar anúncio" });
    }
  }
);

// ─── GET /api/anuncios ────────────────────────────────────────────────────────
// Feed público com filtros

router.get(
  "/",
  [
    query("page").optional().isInt({ min: 1 }),
    query("limit").optional().isInt({ min: 1, max: 50 }),
    query("valorMin").optional().isFloat({ min: 0 }),
    query("valorMax").optional().isFloat({ min: 0 }),
    query("quartosMin").optional().isInt({ min: 0 }),
  ],
  async (req: AuthRequest, res: Response) => {
    const {
      cidade, estado, tipo, finalidade,
      valorMin, valorMax, quartosMin,
      page = "1", limit = "20",
    } = req.query as Record<string, string>;

    const pageNum  = Math.max(1, parseInt(page));
    const pageSize = Math.min(50, Math.max(1, parseInt(limit)));
    const skip = (pageNum - 1) * pageSize;

    const where: any = { status: "ATIVO" };

    // Filtros de localização (via solicitação)
    if (cidade || estado || tipo || finalidade || quartosMin) {
      where.solicitacao = {};
      if (cidade)      where.solicitacao.cidade    = { contains: cidade, mode: "insensitive" };
      if (estado)      where.solicitacao.estado    = { equals: estado.toUpperCase() };
      if (tipo)        where.solicitacao.tipo       = tipo;
      if (finalidade)  where.solicitacao.finalidade = finalidade;
      if (quartosMin)  where.solicitacao.quartos   = { gte: parseInt(quartosMin) };
    }

    // Filtros de valor (no anúncio)
    if (valorMin) where.valor = { ...(where.valor || {}), gte: parseFloat(valorMin) };
    if (valorMax) where.valor = { ...(where.valor || {}), lte: parseFloat(valorMax) };

    try {
      const [anuncios, total] = await Promise.all([
        prisma.anuncio.findMany({
          where,
          include: {
            corretor: {
              select: {
                id: true, nome: true, avatar: true,
                creci: true, creciVerified: true,
                cidade: true, estado: true,
              },
            },
            solicitacao: {
              select: {
                id: true, titulo: true, tipo: true, finalidade: true,
                endereco: true, cidade: true, estado: true,
                area: true, quartos: true, banheiros: true, vagas: true,
              },
            },
            midias: { orderBy: { ordem: "asc" }, take: 1 },
            _count: { select: { interesses: true } },
          },
          orderBy: { createdAt: "desc" },
          skip,
          take: pageSize,
        }),
        prisma.anuncio.count({ where }),
      ]);

      return res.json({
        data: anuncios,
        meta: {
          total,
          page: pageNum,
          pages: Math.ceil(total / pageSize),
          limit: pageSize,
        },
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao listar anúncios" });
    }
  }
);

// ─── GET /api/anuncios/meus ───────────────────────────────────────────────────
// CORRETOR vê seus próprios anúncios

router.get("/meus", authenticate, requireTipo("CORRETOR", "IMOBILIARIA"), async (req: AuthRequest, res: Response) => {
  try {
    const anuncios = await prisma.anuncio.findMany({
      where: { corretorId: req.user!.userId },
      include: {
        solicitacao: {
          select: {
            id: true, titulo: true, tipo: true, finalidade: true,
            cidade: true, estado: true, valorMinimo: true,
          },
        },
        midias: { orderBy: { ordem: "asc" }, take: 1 },
        _count: { select: { interesses: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json(anuncios);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao listar anúncios" });
  }
});

// ─── GET /api/anuncios/:id ────────────────────────────────────────────────────

router.get("/:id", async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const anuncio = await prisma.anuncio.findUnique({
      where: { id },
      include: {
        corretor: {
          select: {
            id: true, nome: true, avatar: true,
            creci: true, creciVerified: true,
            cidade: true, estado: true, bio: true,
          },
        },
        solicitacao: {
          select: {
            id: true, titulo: true, tipo: true, finalidade: true,
            endereco: true, cidade: true, estado: true,
            area: true, quartos: true, banheiros: true, vagas: true,
            descricao: true, valorMinimo: true,
          },
        },
        midias: { orderBy: { ordem: "asc" } },
        _count: { select: { interesses: true } },
      },
    });

    if (!anuncio) return res.status(404).json({ error: "Anúncio não encontrado" });
    if (anuncio.status !== "ATIVO") return res.status(404).json({ error: "Anúncio não disponível" });

    // Incrementa views (não aguarda para não bloquear resposta)
    prisma.anuncio.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => {});

    // Verifica se o usuário autenticado tem interesse
    let temInteresse = false;
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      // Tenta decodificar o token sem bloquear se inválido
      try {
        const { verifyToken } = await import("../lib/jwt");
        const payload = verifyToken(authHeader.split(" ")[1]);
        const interesse = await prisma.interesse.findUnique({
          where: { userId_anuncioId: { userId: payload.userId, anuncioId: id } },
        });
        temInteresse = !!interesse;
      } catch {
        // token inválido ou ausente — ignora
      }
    }

    return res.json({ ...anuncio, temInteresse });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao buscar anúncio" });
  }
});

// ─── POST /api/anuncios/:id/interesse ────────────────────────────────────────

router.post("/:id/interesse", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  try {
    const anuncio = await prisma.anuncio.findUnique({ where: { id } });
    if (!anuncio || anuncio.status !== "ATIVO") {
      return res.status(404).json({ error: "Anúncio não encontrado" });
    }

    // Evita duplicata (upsert silencioso)
    const existente = await prisma.interesse.findUnique({
      where: { userId_anuncioId: { userId, anuncioId: id } },
    });
    if (existente) {
      return res.status(409).json({ error: "Interesse já registrado" });
    }

    const interesse = await prisma.interesse.create({
      data: { userId, anuncioId: id },
    });

    // Notifica o corretor sobre o novo interesse
    const anuncioCompleto = await prisma.anuncio.findUnique({
      where: { id },
      select: {
        corretorId: true,
        solicitacao: { select: { titulo: true } },
      },
    });
    const comprador = await prisma.user.findUnique({
      where: { id: userId },
      select: { nome: true },
    });
    if (anuncioCompleto && comprador) {
      const notifInteresse = {
        userId: anuncioCompleto.corretorId,
        titulo: "♥ Novo interesse",
        corpo: `${comprador.nome} marcou interesse em "${anuncioCompleto.solicitacao.titulo}".`,
        link: `/anuncios/${id}`,
      };
      await prisma.notificacao.create({ data: notifInteresse });
      sendPush(notifInteresse.userId, notifInteresse).catch(() => {});
    }

    return res.status(201).json({ interesse });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao registrar interesse" });
  }
});

// ─── DELETE /api/anuncios/:id/interesse ──────────────────────────────────────

router.delete("/:id/interesse", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  try {
    await prisma.interesse.deleteMany({
      where: { userId, anuncioId: id },
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao remover interesse" });
  }
});

export default router;
