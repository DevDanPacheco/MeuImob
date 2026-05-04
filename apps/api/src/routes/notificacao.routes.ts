import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest } from "../middlewares/auth.middleware";

const router = Router();

// ─── GET /api/notificacoes ────────────────────────────────────────────────────

router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const notificacoes = await prisma.notificacao.findMany({
      where: { userId: req.user!.userId },
      orderBy: { createdAt: "desc" },
      take: 50,
    });

    const naoLidas = notificacoes.filter((n) => !n.lida).length;

    return res.json({ notificacoes, naoLidas });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao listar notificações" });
  }
});

// ─── GET /api/notificacoes/contagem ──────────────────────────────────────────

router.get("/contagem", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const naoLidas = await prisma.notificacao.count({
      where: { userId: req.user!.userId, lida: false },
    });
    return res.json({ naoLidas });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao contar notificações" });
  }
});

// ─── PATCH /api/notificacoes/ler-todas ───────────────────────────────────────

router.patch("/ler-todas", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    await prisma.notificacao.updateMany({
      where: { userId: req.user!.userId, lida: false },
      data: { lida: true },
    });
    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao marcar notificações" });
  }
});

// ─── PATCH /api/notificacoes/:id/ler ─────────────────────────────────────────

router.patch("/:id/ler", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  try {
    const notif = await prisma.notificacao.findUnique({ where: { id } });
    if (!notif) return res.status(404).json({ error: "Notificação não encontrada" });
    if (notif.userId !== req.user!.userId) return res.status(403).json({ error: "Acesso negado" });

    const atualizada = await prisma.notificacao.update({
      where: { id },
      data: { lida: true },
    });
    return res.json(atualizada);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao marcar notificação" });
  }
});

export default router;
