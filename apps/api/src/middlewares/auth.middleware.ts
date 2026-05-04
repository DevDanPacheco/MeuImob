import { Request, Response, NextFunction } from "express";
import { verifyToken, JwtPayload } from "../lib/jwt";

export interface AuthRequest extends Request {
  user?: JwtPayload;
}

export function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader?.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Token não fornecido" });
  }

  const token = authHeader.split(" ")[1];

  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: "Token inválido ou expirado" });
  }
}

export function requireTipo(...tipos: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user || !tipos.includes(req.user.tipo)) {
      return res.status(403).json({ error: "Acesso não permitido para este tipo de usuário" });
    }
    next();
  };
}
