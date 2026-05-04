import "dotenv/config";
import express from "express";
import cors from "cors";
import morgan from "morgan";
import path from "path";

import authRoutes from "./routes/auth.routes";
import userRoutes from "./routes/user.routes";
import solicitacaoRoutes from "./routes/solicitacao.routes";
import anuncioRoutes from "./routes/anuncio.routes";
import propostaRoutes from "./routes/proposta.routes";
import chatRoutes from "./routes/chat.routes";
import notificacaoRoutes from "./routes/notificacao.routes";
import pushRoutes from "./routes/push.routes";
import analyticsRoutes from "./routes/analytics.routes";

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || "http://localhost:3000" }));
app.use(express.json());
app.use(morgan("dev"));
app.use("/uploads", express.static(path.join(__dirname, "..", "uploads")));

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/solicitacoes", solicitacaoRoutes);
app.use("/api/anuncios", anuncioRoutes);
app.use("/api/propostas", propostaRoutes);
app.use("/api/chats", chatRoutes);
app.use("/api/notificacoes", notificacaoRoutes);
app.use("/api/push", pushRoutes);
app.use("/api/analytics", analyticsRoutes);

app.get("/health", (_, res) => res.json({ status: "ok", timestamp: new Date() }));

app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err.stack);
  res.status(500).json({ error: "Erro interno do servidor" });
});

export default app;
