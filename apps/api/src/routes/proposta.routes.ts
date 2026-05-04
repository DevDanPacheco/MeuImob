import { Router, Response } from "express";
import { body, validationResult } from "express-validator";
import { prisma } from "../lib/prisma";
import { authenticate, requireTipo, AuthRequest } from "../middlewares/auth.middleware";
import { sendPush } from "../lib/push";

const router = Router();

// ─── POST /api/propostas ──────────────────────────────────────────────────────

router.post(
  "/",
  authenticate,
  requireTipo("CORRETOR", "IMOBILIARIA"),
  [
    body("solicitacaoId").notEmpty().withMessage("ID da solicitação é obrigatório"),
    body("valor").isFloat({ min: 1 }).withMessage("Valor deve ser maior que 0"),
    body("comissao").isFloat({ min: 0, max: 100 }).withMessage("Comissão deve ser entre 0 e 100%"),
    body("mensagem").optional().trim(),
  ],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { solicitacaoId, valor, comissao, mensagem } = req.body;
    const corretorId = req.user!.userId;

    try {
      const solicitacao = await prisma.solicitacao.findUnique({
        where: { id: solicitacaoId },
      });

      if (!solicitacao) {
        return res.status(404).json({ error: "Solicitação não encontrada" });
      }

      if (!["ABERTA", "EM_ANALISE"].includes(solicitacao.status)) {
        return res.status(400).json({ error: "Esta solicitação não aceita mais propostas" });
      }

      if (parseFloat(valor) < solicitacao.valorMinimo) {
        return res.status(400).json({
          error: `Valor deve ser no mínimo ${solicitacao.valorMinimo.toLocaleString("pt-BR", {
            style: "currency", currency: "BRL",
          })}`,
        });
      }

      const existente = await prisma.proposta.findUnique({
        where: { solicitacaoId_corretorId: { solicitacaoId, corretorId } },
      });
      if (existente) {
        return res.status(409).json({ error: "Você já enviou uma proposta para esta solicitação" });
      }

      const proposta = await prisma.proposta.create({
        data: {
          solicitacaoId,
          corretorId,
          valor: parseFloat(valor),
          comissao: parseFloat(comissao),
          mensagem: mensagem || null,
          status: "PENDENTE",
        },
        include: {
          solicitacao: {
            select: { id: true, titulo: true, cidade: true, estado: true, valorMinimo: true },
          },
        },
      });

      // Na primeira proposta: muda para EM_ANALISE e define janela de 48h
      if (solicitacao.status === "ABERTA") {
        const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000);
        await prisma.solicitacao.update({
          where: { id: solicitacaoId },
          data: { status: "EM_ANALISE", expiresAt },
        });

        // Notifica o dono de que chegou a primeira proposta
        const notifPrimeira = {
          userId: solicitacao.donoId,
          titulo: "Sua solicitação recebeu a primeira proposta!",
          corpo: `Você tem 48h para avaliar as propostas de "${solicitacao.titulo}".`,
          link: `/minhas-solicitacoes/${solicitacaoId}`,
        };
        await prisma.notificacao.create({ data: notifPrimeira });
        sendPush(notifPrimeira.userId, notifPrimeira).catch(() => {});
      } else {
        // Notifica o dono de nova proposta
        const notifNova = {
          userId: solicitacao.donoId,
          titulo: "Nova proposta recebida",
          corpo: `Você recebeu uma nova proposta para "${solicitacao.titulo}".`,
          link: `/minhas-solicitacoes/${solicitacaoId}`,
        };
        await prisma.notificacao.create({ data: notifNova });
        sendPush(notifNova.userId, notifNova).catch(() => {});
      }

      return res.status(201).json(proposta);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao enviar proposta" });
    }
  }
);

// ─── GET /api/propostas ───────────────────────────────────────────────────────

router.get("/", authenticate, requireTipo("CORRETOR", "IMOBILIARIA"), async (req: AuthRequest, res: Response) => {
  try {
    const propostas = await prisma.proposta.findMany({
      where: { corretorId: req.user!.userId },
      include: {
        solicitacao: {
          select: {
            id: true, titulo: true, tipo: true, finalidade: true,
            cidade: true, estado: true, valorMinimo: true, status: true,
            midias: { orderBy: { ordem: "asc" }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    });
    return res.json(propostas);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao listar propostas" });
  }
});

// ─── GET /api/propostas/:id ───────────────────────────────────────────────────

router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  try {
    const proposta = await prisma.proposta.findUnique({
      where: { id },
      include: {
        solicitacao: {
          select: {
            id: true, titulo: true, tipo: true, finalidade: true,
            cidade: true, estado: true, valorMinimo: true, status: true,
            donoId: true,
          },
        },
        corretor: {
          select: { id: true, nome: true, avatar: true, creci: true, creciVerified: true },
        },
      },
    });

    if (!proposta) return res.status(404).json({ error: "Proposta não encontrada" });

    const { userId, tipo } = req.user!;
    const isDono = tipo === "DONO" && proposta.solicitacao.donoId === userId;
    const isCorretor = proposta.corretorId === userId;

    if (!isDono && !isCorretor) {
      return res.status(403).json({ error: "Acesso negado" });
    }

    return res.json(proposta);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao buscar proposta" });
  }
});

// ─── PATCH /api/propostas/:id/aceitar ────────────────────────────────────────

router.patch("/:id/aceitar", authenticate, requireTipo("DONO"), async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const proposta = await prisma.proposta.findUnique({
      where: { id },
      include: {
        solicitacao: { select: { id: true, titulo: true, donoId: true, status: true } },
        corretor:    { select: { id: true, nome: true } },
      },
    });

    if (!proposta) return res.status(404).json({ error: "Proposta não encontrada" });
    if (proposta.solicitacao.donoId !== req.user!.userId) {
      return res.status(403).json({ error: "Acesso negado" });
    }
    if (proposta.status !== "PENDENTE") {
      return res.status(400).json({ error: "Apenas propostas pendentes podem ser aceitas" });
    }

    const atualizada = await prisma.proposta.update({
      where: { id },
      data: { status: "ACEITA" },
      include: {
        corretor: { select: { id: true, nome: true, avatar: true, creci: true, creciVerified: true, cidade: true } },
      },
    });

    // Notifica o corretor
    const notifAceita = {
      userId: proposta.corretorId,
      titulo: "🎉 Proposta aceita!",
      corpo: `Sua proposta para "${proposta.solicitacao.titulo}" foi aceita. Agora você pode criar um anúncio.`,
      link: `/solicitacoes/${proposta.solicitacaoId}`,
    };
    await prisma.notificacao.create({ data: notifAceita });
    sendPush(notifAceita.userId, notifAceita).catch(() => {});

    return res.json(atualizada);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao aceitar proposta" });
  }
});

// ─── PATCH /api/propostas/:id/recusar ────────────────────────────────────────

router.patch("/:id/recusar", authenticate, requireTipo("DONO"), async (req: AuthRequest, res: Response) => {
  const { id } = req.params;

  try {
    const proposta = await prisma.proposta.findUnique({
      where: { id },
      include: {
        solicitacao: { select: { id: true, titulo: true, donoId: true } },
      },
    });

    if (!proposta) return res.status(404).json({ error: "Proposta não encontrada" });
    if (proposta.solicitacao.donoId !== req.user!.userId) {
      return res.status(403).json({ error: "Acesso negado" });
    }
    if (proposta.status !== "PENDENTE") {
      return res.status(400).json({ error: "Apenas propostas pendentes podem ser recusadas" });
    }

    const atualizada = await prisma.proposta.update({
      where: { id },
      data: { status: "RECUSADA" },
      include: {
        corretor: { select: { id: true, nome: true, avatar: true, creci: true, creciVerified: true, cidade: true } },
      },
    });

    // Notifica o corretor
    const notifRecusada = {
      userId: proposta.corretorId,
      titulo: "Proposta não selecionada",
      corpo: `Sua proposta para "${proposta.solicitacao.titulo}" não foi selecionada desta vez.`,
      link: `/buscar`,
    };
    await prisma.notificacao.create({ data: notifRecusada });
    sendPush(notifRecusada.userId, notifRecusada).catch(() => {});

    return res.json(atualizada);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao recusar proposta" });
  }
});

export default router;
