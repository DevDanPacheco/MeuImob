import { Router, Response } from "express";
import { body, validationResult } from "express-validator";
import multer from "multer";
import path from "path";
import fs from "fs";
import { prisma } from "../lib/prisma";
import { authenticate, requireTipo, AuthRequest } from "../middlewares/auth.middleware";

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
  limits: { fileSize: 20 * 1024 * 1024 }, // 20MB por arquivo
  fileFilter: (_req, file, cb) => {
    const permitidos = ["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"];
    cb(null, permitidos.includes(file.mimetype));
  },
});

// ─── POST /api/solicitacoes ───────────────────────────────────────────────────

router.post(
  "/",
  authenticate,
  requireTipo("DONO"),
  upload.array("midias", 10),
  [
    body("tipo")
      .isIn(["CASA", "APARTAMENTO", "COBERTURA", "TERRENO", "COMERCIAL"])
      .withMessage("Tipo de imóvel inválido"),
    body("finalidade")
      .isIn(["VENDA", "ALUGUEL"])
      .withMessage("Finalidade inválida"),
    body("titulo").trim().notEmpty().withMessage("Título é obrigatório"),
    body("descricao").trim().notEmpty().withMessage("Descrição é obrigatória"),
    body("endereco").trim().notEmpty().withMessage("Endereço é obrigatório"),
    body("cidade").trim().notEmpty().withMessage("Cidade é obrigatória"),
    body("estado").trim().notEmpty().withMessage("Estado é obrigatório"),
    body("area").isFloat({ min: 1 }).withMessage("Área deve ser maior que 0"),
    body("valorMinimo").isFloat({ min: 1 }).withMessage("Valor mínimo deve ser maior que 0"),
  ],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const {
      tipo, finalidade, titulo, descricao,
      endereco, cidade, estado, latitude, longitude,
      area, quartos, banheiros, vagas, valorMinimo,
    } = req.body;

    try {
      const solicitacao = await prisma.solicitacao.create({
        data: {
          donoId: req.user!.userId,
          tipo,
          finalidade,
          titulo,
          descricao,
          endereco,
          cidade,
          estado,
          latitude: latitude ? parseFloat(latitude) : null,
          longitude: longitude ? parseFloat(longitude) : null,
          area: parseFloat(area),
          quartos: quartos ? parseInt(quartos, 10) : null,
          banheiros: banheiros ? parseInt(banheiros, 10) : null,
          vagas: vagas ? parseInt(vagas, 10) : null,
          valorMinimo: parseFloat(valorMinimo),
          status: "ABERTA",
        },
      });

      const arquivos = req.files as Express.Multer.File[];
      if (arquivos?.length) {
        await prisma.midia.createMany({
          data: arquivos.map((f, i) => ({
            solicitacaoId: solicitacao.id,
            url: `/uploads/${f.filename}`,
            tipo: f.mimetype.startsWith("video") ? "video" : "image",
            ordem: i,
          })),
        });
      }

      const resultado = await prisma.solicitacao.findUnique({
        where: { id: solicitacao.id },
        include: { midias: { orderBy: { ordem: "asc" } } },
      });

      return res.status(201).json(resultado);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao criar solicitação" });
    }
  }
);

// ─── GET /api/solicitacoes ────────────────────────────────────────────────────

router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  const { tipo, userId } = req.user!;

  try {
    if (tipo === "DONO") {
      const solicitacoes = await prisma.solicitacao.findMany({
        where: { donoId: userId },
        include: {
          midias: { orderBy: { ordem: "asc" }, take: 1 },
          _count: { select: { propostas: true } },
        },
        orderBy: { createdAt: "desc" },
      });
      return res.json(solicitacoes);
    }

    // CORRETOR / IMOBILIARIA veem solicitações abertas
    const solicitacoes = await prisma.solicitacao.findMany({
      where: { status: { in: ["ABERTA", "EM_ANALISE"] } },
      include: {
        dono: {
          select: { id: true, nome: true, avatar: true, cidade: true, estado: true },
        },
        midias: { orderBy: { ordem: "asc" }, take: 1 },
        _count: { select: { propostas: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json(solicitacoes);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao listar solicitações" });
  }
});

// ─── GET /api/solicitacoes/:id ────────────────────────────────────────────────

router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const solicitacao = await prisma.solicitacao.findUnique({
      where: { id },
      include: {
        dono: {
          select: {
            id: true, nome: true, avatar: true,
            telefone: true, cidade: true, estado: true,
          },
        },
        midias: { orderBy: { ordem: "asc" } },
        propostas: {
          include: {
            corretor: {
              select: {
                id: true, nome: true, avatar: true,
                creci: true, creciVerified: true, cidade: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        _count: { select: { propostas: true, anuncios: true } },
      },
    });

    if (!solicitacao) {
      return res.status(404).json({ error: "Solicitação não encontrada" });
    }

    // DONO só acessa suas próprias solicitações
    if (req.user!.tipo === "DONO" && solicitacao.donoId !== req.user!.userId) {
      return res.status(403).json({ error: "Acesso negado" });
    }

    return res.json(solicitacao);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao buscar solicitação" });
  }
});

// ─── PATCH /api/solicitacoes/:id/cancelar ────────────────────────────────────

router.patch(
  "/:id/cancelar",
  authenticate,
  requireTipo("DONO"),
  async (req: AuthRequest, res: Response) => {
    const { id } = req.params;

    try {
      const solicitacao = await prisma.solicitacao.findUnique({ where: { id } });

      if (!solicitacao) {
        return res.status(404).json({ error: "Solicitação não encontrada" });
      }

      if (solicitacao.donoId !== req.user!.userId) {
        return res.status(403).json({ error: "Acesso negado" });
      }

      if (solicitacao.status === "CANCELADA") {
        return res.status(400).json({ error: "Solicitação já está cancelada" });
      }

      if (solicitacao.status === "VENDIDA") {
        return res.status(400).json({ error: "Não é possível cancelar uma solicitação encerrada" });
      }

      const atualizada = await prisma.solicitacao.update({
        where: { id },
        data: { status: "CANCELADA" },
      });

      return res.json(atualizada);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao cancelar solicitação" });
    }
  }
);

export default router;
