"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { solicitacaoService, midiaUrl, Solicitacao } from "../../services/api";
import styles from "./minhas.module.scss";

const NAV = [
  { icon: "🏠", label: "Feed",    href: "/feed" },
  { icon: "🔍", label: "Buscar",  href: "/buscar" },
  { icon: "➕", label: "Publicar", href: "/publicar" },
  { icon: "💬", label: "Chat",    href: "/chat" },
  { icon: "👤", label: "Perfil",  href: "/perfil" },
];

const STATUS_CONFIG: Record<string, { label: string; tag: string }> = {
  ABERTA:     { label: "Aberta",      tag: "tag tag--blue" },
  EM_ANALISE: { label: "Em análise",  tag: "tag tag--yellow" },
  ATIVA:      { label: "Ativa",       tag: "tag tag--green" },
  VENDIDA:    { label: "Encerrada",   tag: "tag tag--muted" },
  CANCELADA:  { label: "Cancelada",   tag: "tag tag--red" },
};

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apartamento", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

function formatarValor(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}

export default function MinhasSolicitacoesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!user) return;
    solicitacaoService
      .listar()
      .then((res) => setSolicitacoes(res.data))
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, [user]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (user.tipo !== "DONO") {
    router.replace("/feed");
    return null;
  }

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Minhas solicitações</span>
        <button
          className={styles.novaBtn}
          onClick={() => router.push("/publicar")}
          title="Nova solicitação"
        >
          ＋
        </button>
      </header>

      <main className="screen">
        {carregando && (
          <div className={styles.loading}>
            <div className={styles.spinner} />
          </div>
        )}

        {!carregando && solicitacoes.length === 0 && (
          <div className={styles.emptyState}>
            <span className={styles.emptyIcon}>🏘️</span>
            <p className={styles.emptyTitle}>Nenhuma solicitação ainda</p>
            <p className={styles.emptyDesc}>
              Crie sua primeira solicitação e receba propostas de corretores.
            </p>
            <button
              className="btn btn--primary"
              style={{ marginTop: 20 }}
              onClick={() => router.push("/publicar")}
            >
              Criar solicitação
            </button>
          </div>
        )}

        {!carregando &&
          solicitacoes.map((s) => {
            const status = STATUS_CONFIG[s.status] ?? { label: s.status, tag: "tag tag--muted" };
            const foto = s.midias?.[0];

            return (
              <div
                key={s.id}
                className={styles.card}
                onClick={() => router.push(`/minhas-solicitacoes/${s.id}`)}
              >
                <div className={styles.cardLeft}>
                  {foto ? (
                    <img
                      className={styles.thumb}
                      src={midiaUrl(foto.url)}
                      alt={s.titulo}
                    />
                  ) : (
                    <div className={styles.thumbPlaceholder}>🏠</div>
                  )}
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardHeader}>
                    <span className={status.tag}>{status.label}</span>
                    <span className={styles.cardTipo}>
                      {TIPO_LABEL[s.tipo]} · {s.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                    </span>
                  </div>
                  <p className={styles.cardTitulo}>{s.titulo}</p>
                  <p className={styles.cardLocalizacao}>
                    📍 {s.cidade}, {s.estado}
                  </p>
                  <div className={styles.cardFooter}>
                    <span className={styles.cardValor}>{formatarValor(s.valorMinimo)}</span>
                    <span className={styles.cardPropostas}>
                      {s._count?.propostas ?? 0} proposta{s._count?.propostas !== 1 ? "s" : ""}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
      </main>

      <nav className="bottom-nav">
        {NAV.map((item) => (
          <div
            key={item.href}
            className={`nav-item`}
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
