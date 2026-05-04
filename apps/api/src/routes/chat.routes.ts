import { Router, Response } from "express";
import { body, validationResult } from "express-validator";
import { prisma } from "../lib/prisma";
import { authenticate, AuthRequest } from "../middlewares/auth.middleware";
import { sendPush } from "../lib/push";

const router = Router();

// ─── POST /api/chats ──────────────────────────────────────────────────────────
// Inicia ou retorna um chat existente entre o usuário e o corretor de um anúncio

router.post(
  "/",
  authenticate,
  [body("anuncioId").notEmpty().withMessage("ID do anúncio é obrigatório")],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { anuncioId } = req.body;
    const iniciadorId = req.user!.userId;

    try {
      const anuncio = await prisma.anuncio.findUnique({
        where: { id: anuncioId },
        select: { id: true, corretorId: true, status: true },
      });

      if (!anuncio || anuncio.status !== "ATIVO") {
        return res.status(404).json({ error: "Anúncio não encontrado" });
      }

      const corretorId = anuncio.corretorId;

      if (iniciadorId === corretorId) {
        return res.status(400).json({ error: "Você não pode iniciar um chat com você mesmo" });
      }

      // Verifica se já existe chat entre os dois para este anúncio
      const meusChatIds = await prisma.chatParticipant
        .findMany({ where: { userId: iniciadorId }, select: { chatId: true } })
        .then((r) => r.map((c) => c.chatId));

      const chatExistente = await prisma.chat.findFirst({
        where: {
          id: { in: meusChatIds },
          anuncioId,
          participantes: { some: { userId: corretorId } },
        },
      });

      if (chatExistente) {
        return res.json({ chatId: chatExistente.id });
      }

      // Cria novo chat
      const chat = await prisma.chat.create({
        data: {
          anuncioId,
          participantes: {
            create: [{ userId: iniciadorId }, { userId: corretorId }],
          },
        },
      });

      // Notifica o corretor
      const iniciador = await prisma.user.findUnique({
        where: { id: iniciadorId },
        select: { nome: true },
      });

      const notifChat = {
        userId: corretorId,
        titulo: "💬 Nova conversa",
        corpo: `${iniciador?.nome ?? "Um comprador"} quer conversar sobre o seu anúncio.`,
        link: `/chat/${chat.id}`,
      };
      await prisma.notificacao.create({ data: notifChat });
      sendPush(notifChat.userId, notifChat).catch(() => {});

      return res.status(201).json({ chatId: chat.id });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao iniciar conversa" });
    }
  }
);

// ─── GET /api/chats/contagem ──────────────────────────────────────────────────
// Total de mensagens não lidas do usuário (para badge no nav)

router.get("/contagem", authenticate, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;

  try {
    const meusChatIds = await prisma.chatParticipant
      .findMany({ where: { userId }, select: { chatId: true } })
      .then((r) => r.map((c) => c.chatId));

    const naoLidas = await prisma.mensagem.count({
      where: {
        chatId: { in: meusChatIds },
        remetenteId: { not: userId },
        lida: false,
      },
    });

    return res.json({ naoLidas });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao contar mensagens" });
  }
});

// ─── GET /api/chats ───────────────────────────────────────────────────────────
// Lista conversas do usuário autenticado

router.get("/", authenticate, async (req: AuthRequest, res: Response) => {
  const userId = req.user!.userId;

  try {
    const participacoes = await prisma.chatParticipant.findMany({
      where: { userId },
      include: {
        chat: {
          include: {
            participantes: {
              include: {
                user: { select: { id: true, nome: true, avatar: true, tipo: true } },
              },
            },
            mensagens: {
              orderBy: { createdAt: "desc" },
              take: 1,
              include: { remetente: { select: { id: true, nome: true } } },
            },
          },
        },
      },
      orderBy: { chat: { createdAt: "desc" } },
    });

    // Conta não lidas por chat
    const chatIds = participacoes.map((p) => p.chatId);
    const naoLidasGrupo = await prisma.mensagem.groupBy({
      by: ["chatId"],
      where: { chatId: { in: chatIds }, remetenteId: { not: userId }, lida: false },
      _count: { id: true },
    });
    const naoLidasMap: Record<string, number> = {};
    naoLidasGrupo.forEach((g) => { naoLidasMap[g.chatId] = g._count.id; });

    // Busca títulos dos anúncios
    const anuncioIds = participacoes
      .map((p) => p.chat.anuncioId)
      .filter((id): id is string => !!id);

    const anuncios = await prisma.anuncio.findMany({
      where: { id: { in: anuncioIds } },
      select: {
        id: true,
        solicitacao: { select: { titulo: true, cidade: true, estado: true } },
      },
    });
    const anuncioMap: Record<string, { id: string; titulo: string }> = {};
    anuncios.forEach((a) => {
      anuncioMap[a.id] = { id: a.id, titulo: a.solicitacao.titulo };
    });

    const resultado = participacoes.map((p) => {
      const { chat } = p;
      const outroParticipante = chat.participantes.find((cp) => cp.userId !== userId);
      return {
        id: chat.id,
        anuncioId: chat.anuncioId,
        createdAt: chat.createdAt,
        naoLidas: naoLidasMap[chat.id] ?? 0,
        outroUsuario: outroParticipante?.user ?? null,
        ultimaMensagem: chat.mensagens[0] ?? null,
        anuncio: chat.anuncioId ? anuncioMap[chat.anuncioId] : undefined,
      };
    });

    return res.json(resultado);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao listar conversas" });
  }
});

// ─── GET /api/chats/:id ───────────────────────────────────────────────────────
// Detalhe do chat com mensagens e marca como lidas

router.get("/:id", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  try {
    const chat = await prisma.chat.findUnique({
      where: { id },
      include: {
        participantes: {
          include: {
            user: { select: { id: true, nome: true, avatar: true, tipo: true } },
          },
        },
        mensagens: {
          orderBy: { createdAt: "asc" },
          take: 100,
          include: { remetente: { select: { id: true, nome: true, avatar: true } } },
        },
      },
    });

    if (!chat) return res.status(404).json({ error: "Conversa não encontrada" });

    const eParticipante = chat.participantes.some((p) => p.userId === userId);
    if (!eParticipante) return res.status(403).json({ error: "Acesso negado" });

    // Marca mensagens do outro como lidas
    await prisma.mensagem.updateMany({
      where: { chatId: id, remetenteId: { not: userId }, lida: false },
      data: { lida: true },
    });

    const outroParticipante = chat.participantes.find((p) => p.userId !== userId);

    let anuncioInfo = undefined;
    if (chat.anuncioId) {
      const anuncio = await prisma.anuncio.findUnique({
        where: { id: chat.anuncioId },
        select: {
          id: true,
          valor: true,
          solicitacao: { select: { titulo: true, cidade: true, estado: true } },
        },
      });
      if (anuncio) {
        anuncioInfo = {
          id: anuncio.id,
          valor: anuncio.valor,
          titulo: anuncio.solicitacao.titulo,
          cidade: anuncio.solicitacao.cidade,
          estado: anuncio.solicitacao.estado,
        };
      }
    }

    return res.json({
      id: chat.id,
      anuncioId: chat.anuncioId,
      mensagens: chat.mensagens,
      outroUsuario: outroParticipante?.user ?? null,
      anuncio: anuncioInfo,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao buscar conversa" });
  }
});

// ─── POST /api/chats/:id/mensagens ────────────────────────────────────────────
// Envia uma mensagem no chat

router.post(
  "/:id/mensagens",
  authenticate,
  [body("texto").trim().notEmpty().withMessage("Mensagem não pode ser vazia")],
  async (req: AuthRequest, res: Response) => {
    const erros = validationResult(req);
    if (!erros.isEmpty()) {
      return res.status(400).json({ errors: erros.array() });
    }

    const { id } = req.params;
    const { texto } = req.body;
    const userId = req.user!.userId;

    try {
      const chat = await prisma.chat.findUnique({
        where: { id },
        include: { participantes: { select: { userId: true } } },
      });

      if (!chat) return res.status(404).json({ error: "Conversa não encontrada" });

      const eParticipante = chat.participantes.some((p) => p.userId === userId);
      if (!eParticipante) return res.status(403).json({ error: "Acesso negado" });

      const mensagem = await prisma.mensagem.create({
        data: { chatId: id, remetenteId: userId, texto },
        include: { remetente: { select: { id: true, nome: true, avatar: true } } },
      });

      // Notifica o outro participante
      const outroId = chat.participantes.find((p) => p.userId !== userId)?.userId;
      if (outroId) {
        const remetente = await prisma.user.findUnique({
          where: { id: userId },
          select: { nome: true },
        });
        const notifMsg = {
          userId: outroId,
          titulo: `💬 ${remetente?.nome ?? "Alguém"}`,
          corpo: texto.length > 60 ? texto.slice(0, 60) + "..." : texto,
          link: `/chat/${id}`,
        };
        await prisma.notificacao.create({ data: notifMsg });
        sendPush(notifMsg.userId, notifMsg).catch(() => {});
      }

      return res.status(201).json(mensagem);
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: "Erro ao enviar mensagem" });
    }
  }
);

// ─── PATCH /api/chats/:id/ler ─────────────────────────────────────────────────
// Marca todas as mensagens não lidas do outro usuário como lidas

router.patch("/:id/ler", authenticate, async (req: AuthRequest, res: Response) => {
  const { id } = req.params;
  const userId = req.user!.userId;

  try {
    const chat = await prisma.chat.findUnique({
      where: { id },
      include: { participantes: { select: { userId: true } } },
    });

    if (!chat) return res.status(404).json({ error: "Conversa não encontrada" });

    const eParticipante = chat.participantes.some((p) => p.userId === userId);
    if (!eParticipante) return res.status(403).json({ error: "Acesso negado" });

    await prisma.mensagem.updateMany({
      where: { chatId: id, remetenteId: { not: userId }, lida: false },
      data: { lida: true },
    });

    return res.json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Erro ao marcar mensagens" });
  }
});

export default router;
