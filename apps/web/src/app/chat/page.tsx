"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { chatService, ChatResumo } from "../../services/api";
import styles from "./chat.module.scss";

function formatarTempo(iso: string) {
  const d = new Date(iso);
  const agora = Date.now();
  const diff = agora - d.getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Agora";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const dias = Math.floor(h / 24);
  if (dias < 7) return `${dias}d`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export default function ChatListPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [chats, setChats] = useState<ChatResumo[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    chatService
      .listar()
      .then((res) => setChats(res.data))
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, []);

  if (!user) {
    router.replace("/login");
    return null;
  }

  return (
    <div className="app-shell">
      <header className="header">
        <span className="logo">Chat</span>
        <span />
      </header>

      <main className="screen">
        {carregando && (
          <div className={styles.loadingFull}><div className={styles.spinner} /></div>
        )}

        {!carregando && chats.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>💬</div>
            <p className={styles.emptyTitle}>Nenhuma conversa ainda</p>
            <p className={styles.emptyDesc}>
              {user.tipo === "COMPRADOR"
                ? "Encontre um imóvel e toque em 'Falar com corretor' para iniciar uma conversa."
                : "Compradores interessados nos seus anúncios aparecerão aqui."}
            </p>
            {user.tipo === "COMPRADOR" && (
              <button
                className="btn btn--primary"
                style={{ marginTop: 20 }}
                onClick={() => router.push("/buscar")}
              >
                Buscar imóveis
              </button>
            )}
          </div>
        )}

        {chats.map((chat) => {
          const outro = chat.outroUsuario;
          const inicial = outro?.nome.charAt(0).toUpperCase() ?? "?";
          const temNaoLidas = chat.naoLidas > 0;
          const ultimaMsg = chat.ultimaMensagem;

          return (
            <div
              key={chat.id}
              className={`${styles.chatItem} ${temNaoLidas ? styles.chatItemNaoLido : ""}`}
              onClick={() => router.push(`/chat/${chat.id}`)}
            >
              <div className="avatar avatar--md">{inicial}</div>

              <div className={styles.chatInfo}>
                <div className={styles.chatTop}>
                  <span className={styles.chatNome}>{outro?.nome ?? "Usuário"}</span>
                  {ultimaMsg && (
                    <span className={styles.chatTempo}>
                      {formatarTempo(ultimaMsg.createdAt)}
                    </span>
                  )}
                </div>

                {chat.anuncio && (
                  <p className={styles.chatAnuncio}>📋 {chat.anuncio.titulo}</p>
                )}

                <div className={styles.chatPreview}>
                  <p className={`${styles.chatUltima} ${temNaoLidas ? styles.chatUltimaNaoLida : ""}`}>
                    {ultimaMsg
                      ? `${ultimaMsg.remetente.id === user.id ? "Você: " : ""}${ultimaMsg.texto}`
                      : "Conversa iniciada"}
                  </p>
                  {temNaoLidas && (
                    <span className={styles.naoLidasBadge}>
                      {chat.naoLidas > 9 ? "9+" : chat.naoLidas}
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </main>

      <nav className="bottom-nav">
        {[
          { icon: "🏠", label: "Feed",    href: "/feed" },
          { icon: "🔍", label: "Buscar",  href: "/buscar" },
          { icon: "➕", label: "Publicar", href: user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA" ? "/anuncios/novo" : "/publicar" },
          { icon: "💬", label: "Chat",    href: "/chat" },
          { icon: "👤", label: "Perfil",  href: "/perfil" },
        ].map((item) => (
          <div
            key={item.href}
            className={`nav-item ${item.href === "/chat" ? "active" : ""}`}
            onClick={() => router.push(item.href)}
          >
            <span className="nav-icon">{item.icon}</span>
            <span>{item.label}</span>
            <div className="nav-dot" />
          </div>
        ))}
      </nav>
    </div>
  );
}
