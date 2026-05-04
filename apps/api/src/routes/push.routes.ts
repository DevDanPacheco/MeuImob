import { Router, Response } from "express";
import { body, validationResult } from "express-validator";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest } from "../middlewares/auth.middleware";

const router = Router();

// ─── GET /api/push/vapid-public-key ──────────────────────────────────────────
// Retorna a chave pública VAPID para o frontend assinar as notificações

router.get("/vapid-public-key", (_req, res) => {
  const key = process.env.VAPID_PUBLIC_KEY || "";
  return res.json({ publicKey: key });
});

// ─── POST /api/push/subscribe ─────────────────────────────────────────────────
// Registra ou atualiza a assinatura push do dispositivo do usuário

router.post(
  "/subscribe",
  authenticate,
  [
    body("endpoint").notEmpty().isURL().withMessage("endpoint inválido"),
    body("p256dh").notEmpty().withMessage("p256dh é obrigatório"),
    body("auth").notEmpty().withMessage("auth é obrigatório"),
  ],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { endpoint, p256dh, auth } = req.body;
    const userId = req.user!.userId;

    try {
      await prisma.pushSubscription.upsert({
        where: { endpoint },
        create: { userId, endpoint, p256dh, auth },
        update: { userId, p256dh, auth },
      });
      return res.status(201).json({ ok: true });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao salvar assinatura" });
    }
  }
);

// ─── DELETE /api/push/unsubscribe ─────────────────────────────────────────────
// Remove a assinatura push do dispositivo (ex.: ao fazer logout)

router.delete(
  "/unsubscribe",
  authenticate,
  [body("endpoint").notEmpty().withMessage("endpoint é obrigatório")],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { endpoint } = req.body;
    const userId = req.user!.userId;

    try {
      await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
      return res.json({ ok: true });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao remover assinatura" });
    }
  }
);

export default router;
