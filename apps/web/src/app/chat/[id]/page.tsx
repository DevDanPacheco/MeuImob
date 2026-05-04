"use client";
import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import { chatService, ChatDetalhe, MensagemChat, formatarValor } from "../../../services/api";
import styles from "./conversa.module.scss";

function formatarHora(iso: string) {
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

function formatarDia(iso: string) {
  const d = new Date(iso);
  const hoje = new Date();
  const ontem = new Date(hoje);
  ontem.setDate(ontem.getDate() - 1);

  if (d.toDateString() === hoje.toDateString()) return "Hoje";
  if (d.toDateString() === ontem.toDateString()) return "Ontem";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export default function ConversaPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const chatId = params.id as string;

  const [chat, setChat] = useState<ChatDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const mensagensRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const ultimaIdRef = useRef<string>("");

  const scrollParaBaixo = useCallback((suave = false) => {
    const el = mensagensRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: suave ? "smooth" : "auto" });
  }, []);

  // Carrega o chat (e marca como lido)
  const carregarChat = useCallback(
    async (silencioso = false) => {
      try {
        const res = await chatService.buscar(chatId);
        const dados = res.data;
        const msgs = dados.mensagens;
        const ultima = msgs[msgs.length - 1];

        setChat(dados);

        // Scroll só se chegou mensagem nova
        if (ultima && ultima.id !== ultimaIdRef.current) {
          ultimaIdRef.current = ultima.id;
          setTimeout(() => scrollParaBaixo(!silencioso), 50);
        }
      } catch {
        if (!silencioso) router.replace("/chat");
      } finally {
        if (!silencioso) setCarregando(false);
      }
    },
    [chatId, router, scrollParaBaixo]
  );

  useEffect(() => {
    if (!chatId) return;
    carregarChat(false);
    const intervalo = setInterval(() => carregarChat(true), 3_000);
    return () => clearInterval(intervalo);
  }, [chatId, carregarChat]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  async function handleEnviar() {
    if (!texto.trim() || enviando) return;
    const textoEnviar = texto.trim();
    setTexto("");
    setErro("");
    setEnviando(true);

    // Otimista: adiciona a mensagem localmente antes da resposta
    const msgOtimista: MensagemChat = {
      id: `temp-${Date.now()}`,
      chatId,
      remetenteId: user!.id,
      texto: textoEnviar,
      lida: false,
      createdAt: new Date().toISOString(),
      remetente: { id: user!.id, nome: user!.nome },
    };
    setChat((c) => c ? { ...c, mensagens: [...c.mensagens, msgOtimista] } : c);
    setTimeout(() => scrollParaBaixo(true), 50);

    try {
      await chatService.enviarMensagem(chatId, textoEnviar);
      carregarChat(true);
    } catch {
      setErro("Falha ao enviar. Tente novamente.");
      setChat((c) =>
        c ? { ...c, mensagens: c.mensagens.filter((m) => m.id !== msgOtimista.id) } : c
      );
      setTexto(textoEnviar);
    } finally {
      setEnviando(false);
      inputRef.current?.focus();
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleEnviar();
    }
  }

  if (carregando) {
    return (
      <div className="app-shell">
        <div className={styles.loadingFull}><div className={styles.spinner} /></div>
      </div>
    );
  }

  if (!chat) return null;

  const outro = chat.outroUsuario;
  const inicial = outro?.nome.charAt(0).toUpperCase() ?? "?";
  const msgs = chat.mensagens;

  // Agrupa mensagens por dia para os separadores
  const grupos: { dia: string; msgs: MensagemChat[] }[] = [];
  msgs.forEach((m) => {
    const dia = formatarDia(m.createdAt);
    const ultimo = grupos[grupos.length - 1];
    if (ultimo && ultimo.dia === dia) {
      ultimo.msgs.push(m);
    } else {
      grupos.push({ dia, msgs: [m] });
    }
  });

  return (
    <div className="app-shell" style={{ display: "flex", flexDirection: "column" }}>
      {/* Header */}
      <header className={styles.header}>
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <div className="avatar avatar--sm">{inicial}</div>
        <div className={styles.headerInfo}>
          <p className={styles.headerNome}>{outro?.nome ?? "Usuário"}</p>
          {chat.anuncio && (
            <p className={styles.headerAnuncio}>
              {chat.anuncio.titulo} · {formatarValor(chat.anuncio.valor)}
            </p>
          )}
        </div>
        {chat.anuncio && (
          <button
            className={styles.verAnuncioBtn}
            onClick={() => router.push(`/anuncios/${chat.anuncioId}`)}
          >
            Ver
          </button>
        )}
      </header>

      {/* Mensagens */}
      <div className={styles.mensagens} ref={mensagensRef}>
        {msgs.length === 0 && (
          <div className={styles.semMensagens}>
            <p>Diga olá! Envie sua primeira mensagem.</p>
          </div>
        )}

        {grupos.map((grupo) => (
          <div key={grupo.dia}>
            <div className={styles.diaSeparador}>{grupo.dia}</div>
            {grupo.msgs.map((m) => {
              const minha = m.remetenteId === user.id;
              return (
                <div
                  key={m.id}
                  className={`${styles.bolha} ${minha ? styles.bolhaMinha : styles.bolhaOutro}`}
                >
                  <p className={styles.bolhaTexto}>{m.texto}</p>
                  <div className={styles.bolhaMeta}>
                    <span className={styles.bolhaHora}>{formatarHora(m.createdAt)}</span>
                    {minha && (
                      <span className={styles.lido}>{m.lida ? "✓✓" : "✓"}</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Input */}
      <div className={styles.inputArea}>
        {erro && <p className={styles.erroMsg}>{erro}</p>}
        <div className={styles.inputRow}>
          <textarea
            ref={inputRef}
            className={styles.input}
            placeholder="Digite uma mensagem..."
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={1}
            disabled={enviando}
          />
          <button
            className={styles.enviarBtn}
            onClick={handleEnviar}
            disabled={!texto.trim() || enviando}
          >
            {enviando ? (
              <span className={styles.enviandoSpinner} />
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                <path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z" />
              </svg>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
