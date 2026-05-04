import { Router, Response } from "express";
import { prisma } from "../lib/prisma";
import { authenticate, requireTipo, AuthRequest } from "../middlewares/auth.middleware";

const router = Router();

// ─── GET /api/analytics/corretor ─────────────────────────────────────────────
// Performance de cada anúncio: views, interesses e contatos (chats)

router.get(
  "/corretor",
  authenticate,
  requireTipo("CORRETOR", "IMOBILIARIA"),
  async (req: AuthRequest, res: Response) => {
    const corretorId = req.user!.userId;

    try {
      const anuncios = await prisma.anuncio.findMany({
        where: { corretorId },
        include: {
          _count: { select: { interesses: true } },
          solicitacao: {
            select: { titulo: true, cidade: true, estado: true, tipo: true, finalidade: true },
          },
          midias: { orderBy: { ordem: "asc" }, take: 1 },
        },
        orderBy: { views: "desc" },
      });

      // Conta chats iniciados para cada anúncio
      const anuncioIds = anuncios.map((a) => a.id);
      const chatGrupos = await prisma.chat.groupBy({
        by: ["anuncioId"],
        where: { anuncioId: { in: anuncioIds } },
        _count: { id: true },
      });
      const chatMap: Record<string, number> = {};
      chatGrupos.forEach((g) => {
        if (g.anuncioId) chatMap[g.anuncioId] = g._count.id;
      });

      // Taxa de conversão: interesses / views (evita divisão por zero)
      const resultado = anuncios.map((a) => ({
        id: a.id,
        valor: a.valor,
        comissao: a.comissao,
        status: a.status,
        views: a.views,
        interesses: a._count.interesses,
        chats: chatMap[a.id] ?? 0,
        taxaConversao:
          a.views > 0 ? Math.round((a._count.interesses / a.views) * 100) : 0,
        createdAt: a.createdAt,
        solicitacao: a.solicitacao,
        midias: a.midias,
      }));

      const totais = {
        views:     resultado.reduce((s, a) => s + a.views, 0),
        interesses: resultado.reduce((s, a) => s + a.interesses, 0),
        chats:     resultado.reduce((s, a) => s + a.chats, 0),
        anuncios:  resultado.length,
        ativos:    resultado.filter((a) => a.status === "ATIVO").length,
      };

      return res.json({ totais, anuncios: resultado });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao carregar analytics" });
    }
  }
);

// ─── GET /api/analytics/dono ──────────────────────────────────────────────────
// Para cada solicitação do dono: views totais, interesses, breakdown por corretor

router.get(
  "/dono",
  authenticate,
  requireTipo("DONO"),
  async (req: AuthRequest, res: Response) => {
    const donoId = req.user!.userId;

    try {
      const solicitacoes = await prisma.solicitacao.findMany({
        where: { donoId },
        include: {
          midias: { orderBy: { ordem: "asc" }, take: 1 },
          anuncios: {
            include: {
              _count: { select: { interesses: true } },
              corretor: {
                select: {
                  id: true,
                  nome: true,
                  avatar: true,
                  creci: true,
                  creciVerified: true,
                  cidade: true,
                },
              },
            },
            orderBy: { views: "desc" },
          },
          _count: { select: { propostas: true } },
        },
        orderBy: { createdAt: "desc" },
      });

      const resultado = solicitacoes.map((sol) => {
        const totalViews     = sol.anuncios.reduce((s, a) => s + a.views, 0);
        const totalInteresses = sol.anuncios.reduce((s, a) => s + a._count.interesses, 0);
        const maxViews = sol.anuncios.reduce((m, a) => Math.max(m, a.views), 1);

        return {
          id: sol.id,
          titulo: sol.titulo,
          status: sol.status,
          tipo: sol.tipo,
          finalidade: sol.finalidade,
          cidade: sol.cidade,
          estado: sol.estado,
          valorMinimo: sol.valorMinimo,
          createdAt: sol.createdAt,
          totalPropostas: sol._count.propostas,
          midia: sol.midias[0] ?? null,
          totalViews,
          totalInteresses,
          anuncios: sol.anuncios.map((a) => ({
            id: a.id,
            valor: a.valor,
            status: a.status,
            views: a.views,
            interesses: a._count.interesses,
            percentualViews: Math.round((a.views / maxViews) * 100),
            corretor: a.corretor,
          })),
        };
      });

      const corretoresUnicos = new Set(
        solicitacoes.flatMap((sol) => sol.anuncios.map((a) => a.corretorId))
      ).size;

      const totais = {
        views:       resultado.reduce((s, sol) => s + sol.totalViews, 0),
        interesses:  resultado.reduce((s, sol) => s + sol.totalInteresses, 0),
        corretores:  corretoresUnicos,
        solicitacoes: resultado.length,
        ativas:      resultado.filter((s) => s.status === "ATIVA").length,
      };

      return res.json({ totais, solicitacoes: resultado });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao carregar analytics" });
    }
  }
);

export default router;
