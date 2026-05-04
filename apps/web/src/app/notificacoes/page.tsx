"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { notificacaoService, Notificacao } from "../../services/api";
import styles from "./notificacoes.module.scss";

function formatarData(iso: string) {
  const d = new Date(iso);
  const agora = Date.now();
  const diff = agora - d.getTime();
  const min = Math.floor(diff / 60_000);
  if (min < 1) return "Agora";
  if (min < 60) return `${min}min atrás`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h atrás`;
  const dias = Math.floor(h / 24);
  if (dias < 7) return `${dias}d atrás`;
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export default function NotificacoesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [marcandoTodas, setMarcandoTodas] = useState(false);

  useEffect(() => {
    notificacaoService
      .listar()
      .then((res) => setNotificacoes(res.data.notificacoes))
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, []);

  if (!user) {
    router.replace("/login");
    return null;
  }

  async function marcarLida(id: string) {
    const notif = notificacoes.find((n) => n.id === id);
    if (!notif || notif.lida) return;
    setNotificacoes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, lida: true } : n))
    );
    notificacaoService.marcarLida(id).catch(console.error);
  }

  async function handleClick(notif: Notificacao) {
    await marcarLida(notif.id);
    if (notif.link) router.push(notif.link);
  }

  async function marcarTodas() {
    setMarcandoTodas(true);
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
    try {
      await notificacaoService.marcarTodas();
    } catch {
      // optimistic — silencioso
    } finally {
      setMarcandoTodas(false);
    }
  }

  const naoLidas = notificacoes.filter((n) => !n.lida).length;

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>
          Notificações
          {naoLidas > 0 && <span className={styles.headerBadge}>{naoLidas}</span>}
        </span>
        {naoLidas > 0 ? (
          <button
            className={styles.lerTodasBtn}
            onClick={marcarTodas}
            disabled={marcandoTodas}
          >
            {marcandoTodas ? "..." : "Ler todas"}
          </button>
        ) : (
          <span />
        )}
      </header>

      <main className="screen">
        {carregando && (
          <div className={styles.loadingFull}><div className={styles.spinner} /></div>
        )}

        {!carregando && notificacoes.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>🔔</div>
            <p className={styles.emptyTitle}>Sem notificações</p>
            <p className={styles.emptyDesc}>Você será notificado sobre propostas, aceites e novidades.</p>
          </div>
        )}

        {notificacoes.map((n) => (
          <div
            key={n.id}
            className={`${styles.item} ${!n.lida ? styles.itemNaoLida : ""}`}
            onClick={() => handleClick(n)}
          >
            {!n.lida && <div className={styles.dot} />}
            <div className={styles.itemBody}>
              <p className={styles.itemTitulo}>{n.titulo}</p>
              <p className={styles.itemCorpo}>{n.corpo}</p>
              <p className={styles.itemData}>{formatarData(n.createdAt)}</p>
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}
