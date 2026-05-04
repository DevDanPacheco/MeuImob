import { Router, Request, Response } from "express";
import { body, validationResult } from "express-validator";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma";
import { signToken } from "../lib/jwt";
import { authenticate, AuthRequest } from "../middlewares/auth.middleware";

const router = Router();

// ─── POST /api/auth/register ──────────────────────────────────────────────────
router.post(
  "/register",
  [
    body("nome").trim().notEmpty().withMessage("Nome é obrigatório"),
    body("email").isEmail().withMessage("E-mail inválido"),
    body("senha").isLength({ min: 6 }).withMessage("Senha deve ter no mínimo 6 caracteres"),
    body("tipo").isIn(["DONO", "CORRETOR", "IMOBILIARIA", "COMPRADOR"]).withMessage("Tipo inválido"),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { nome, email, senha, tipo, telefone, cidade, estado, creci } = req.body;

    try {
      const existe = await prisma.user.findUnique({ where: { email } });
      if (existe) {
        return res.status(409).json({ error: "E-mail já cadastrado" });
      }

      const senhaHash = await bcrypt.hash(senha, 12);

      const user = await prisma.user.create({
        data: { nome, email, senha: senhaHash, tipo, telefone, cidade, estado, creci },
        select: { id: true, nome: true, email: true, tipo: true, avatar: true, creci: true, creciVerified: true },
      });

      const token = signToken({ userId: user.id, email: user.email, tipo: user.tipo });

      return res.status(201).json({ user, token });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao criar usuário" });
    }
  }
);

// ─── POST /api/auth/login ─────────────────────────────────────────────────────
router.post(
  "/login",
  [
    body("email").isEmail().withMessage("E-mail inválido"),
    body("senha").notEmpty().withMessage("Senha é obrigatória"),
  ],
  async (req: Request, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { email, senha } = req.body;

    try {
      const user = await prisma.user.findUnique({ where: { email } });
      if (!user) {
        return res.status(401).json({ error: "Credenciais inválidas" });
      }

      const senhaCorreta = await bcrypt.compare(senha, user.senha);
      if (!senhaCorreta) {
        return res.status(401).json({ error: "Credenciais inválidas" });
      }

      const token = signToken({ userId: user.id, email: user.email, tipo: user.tipo });

      return res.json({
        user: {
          id: user.id,
          nome: user.nome,
          email: user.email,
          tipo: user.tipo,
          avatar: user.avatar,
          creci: user.creci,
          creciVerified: user.creciVerified,
        },
        token,
      });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao fazer login" });
    }
  }
);

// ─── GET /api/auth/me ─────────────────────────────────────────────────────────
router.get("/me", authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.userId },
      select: {
        id: true, nome: true, email: true, tipo: true,
        avatar: true, bio: true, telefone: true,
        creci: true, creciVerified: true,
        cidade: true, estado: true,
        createdAt: true,
      },
    });

    if (!user) return res.status(404).json({ error: "Usuário não encontrado" });

    return res.json(user);
  } catch (err) {
    return res.status(500).json({ error: "Erro ao buscar usuário" });
  }
});

export default router;
