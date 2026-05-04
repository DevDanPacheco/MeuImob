"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  solicitacaoService,
  anuncioService,
  notificacaoService,
  chatService,
  midiaUrl,
  formatarValor,
  Solicitacao,
  AnuncioCard,
} from "../../services/api";
import styles from "./feed.module.scss";

const NAV = [
  { icon: "🏠", label: "Feed",    href: "/feed" },
  { icon: "🔍", label: "Buscar",  href: "/buscar" },
  { icon: "➕", label: "Publicar", href: "/publicar" },
  { icon: "💬", label: "Chat",    href: "/chat" },
  { icon: "👤", label: "Perfil",  href: "/perfil" },
];

const STATUS_CONFIG: Record<string, { label: string; tag: string }> = {
  ABERTA:     { label: "Aberta",     tag: "tag tag--blue" },
  EM_ANALISE: { label: "Em análise", tag: "tag tag--yellow" },
  ATIVA:      { label: "Ativa",      tag: "tag tag--green" },
  VENDIDA:    { label: "Encerrada",  tag: "tag tag--muted" },
  CANCELADA:  { label: "Cancelada",  tag: "tag tag--red" },
};

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apto", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

const TIPO_EMOJI: Record<string, string> = {
  CASA: "🏡", APARTAMENTO: "🏢", COBERTURA: "🏙️", TERRENO: "🌿", COMERCIAL: "🏪",
};

// ─── FEED DO DONO ─────────────────────────────────────────────────────────────
function FeedDono({ solicitacoes, carregando, router }: {
  solicitacoes: Solicitacao[];
  carregando: boolean;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <>
      <div className={styles.sectionHeader}>
        <p className="section-title" style={{ margin: 0 }}>Minhas solicitações</p>
        <button className={styles.verTodas} onClick={() => router.push("/minhas-solicitacoes")}>
          Ver todas →
        </button>
      </div>

      {carregando && <div className={styles.loadingRow}><div className={styles.spinner} /></div>}

      {!carregando && solicitacoes.length === 0 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🏘️</div>
          <p className={styles.emptyTitle}>Nenhuma solicitação ainda</p>
          <p className={styles.emptyDesc}>
            Crie uma solicitação e receba propostas de corretores verificados.
          </p>
          <button className="btn btn--primary" style={{ marginTop: 20 }} onClick={() => router.push("/publicar")}>
            Criar solicitação
          </button>
        </div>
      )}

      {!carregando && solicitacoes.slice(0, 3).map((s) => {
        const status = STATUS_CONFIG[s.status] ?? { label: s.status, tag: "tag tag--muted" };
        const foto = s.midias?.[0];
        return (
          <div key={s.id} className={styles.solicitacaoCard} onClick={() => router.push(`/minhas-solicitacoes/${s.id}`)}>
            {foto && <img className={styles.solicitacaoThumb} src={midiaUrl(foto.url)} alt={s.titulo} />}
            <div className={styles.solicitacaoBody}>
              <div className={styles.solicitacaoTop}>
                <span className="tag tag--muted" style={{ fontSize: 11 }}>
                  {TIPO_LABEL[s.tipo]} · {s.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                </span>
                <span className={status.tag}>{status.label}</span>
              </div>
              <p className={styles.solicitacaoTitulo}>{s.titulo}</p>
              <div className={styles.solicitacaoFooter}>
                <span className={styles.solicitacaoValor}>{formatarValor(s.valorMinimo)}</span>
                <span className={styles.solicitacaoPropostas}>
                  {s._count?.propostas ?? 0} proposta{s._count?.propostas !== 1 ? "s" : ""}
                </span>
              </div>
            </div>
          </div>
        );
      })}

      {!carregando && solicitacoes.length > 3 && (
        <button className="btn btn--outline" style={{ marginTop: 4 }} onClick={() => router.push("/minhas-solicitacoes")}>
          Ver todas ({solicitacoes.length})
        </button>
      )}
    </>
  );
}

// ─── FEED DO CORRETOR / IMOBILIÁRIA ───────────────────────────────────────────
function FeedCorretor({ solicitacoes, anuncios, carregando, router }: {
  solicitacoes: Solicitacao[];
  anuncios: AnuncioCard[];
  carregando: boolean;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <>
      {/* Atalhos rápidos */}
      <div className={styles.quickActions}>
        <button className={styles.quickBtn} onClick={() => router.push("/anuncios/novo")}>
          <span>📢</span>
          <span>Criar anúncio</span>
        </button>
        <button className={styles.quickBtn} onClick={() => router.push("/minhas-propostas")}>
          <span>📋</span>
          <span>Propostas</span>
        </button>
        <button className={styles.quickBtn} onClick={() => router.push("/analytics")}>
          <span>📊</span>
          <span>Analytics</span>
        </button>
      </div>

      {/* Meus anúncios */}
      {anuncios.length > 0 && (
        <>
          <p className="section-title" style={{ marginTop: 6 }}>Meus anúncios</p>
          {anuncios.slice(0, 2).map((a) => {
            const foto = a.midias?.[0];
            return (
              <div key={a.id} className={styles.solicitacaoCard} onClick={() => router.push(`/anuncios/${a.id}`)}>
                {foto ? (
                  <img className={styles.solicitacaoThumb} src={midiaUrl(foto.url)} alt={a.solicitacao.titulo} />
                ) : (
                  <div className={`${styles.solicitacaoThumb} ${styles.thumbPlaceholder}`}>
                    {TIPO_EMOJI[a.solicitacao.tipo] ?? "🏠"}
                  </div>
                )}
                <div className={styles.solicitacaoBody}>
                  <div className={styles.solicitacaoTop}>
                    <span className="tag tag--muted" style={{ fontSize: 11 }}>
                      {TIPO_LABEL[a.solicitacao.tipo]} · {a.solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                    </span>
                    <span className="tag tag--green">Ativo</span>
                  </div>
                  <p className={styles.solicitacaoTitulo}>{a.solicitacao.titulo}</p>
                  <div className={styles.solicitacaoFooter}>
                    <span className={styles.solicitacaoValor}>{formatarValor(a.valor)}</span>
                    <span className={styles.solicitacaoPropostas}>
                      ♥ {a._count.interesses} · 👁 {a.views}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </>
      )}

      {/* Solicitações abertas */}
      <div className={styles.sectionHeader}>
        <p className="section-title" style={{ margin: 0 }}>Solicitações abertas</p>
        <span className={styles.totalBadge}>{solicitacoes.length}</span>
      </div>

      {carregando && <div className={styles.loadingRow}><div className={styles.spinner} /></div>}

      {!carregando && solicitacoes.length === 0 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>📋</div>
          <p className={styles.emptyTitle}>Nenhuma solicitação aberta</p>
          <p className={styles.emptyDesc}>
            Donos ainda não publicaram solicitações. Volte em breve.
          </p>
        </div>
      )}

      {!carregando && solicitacoes.map((s) => {
        const foto = s.midias?.[0];
        const dono = (s as any).dono;
        return (
          <div key={s.id} className={styles.solicitacaoCard} onClick={() => router.push(`/solicitacoes/${s.id}`)}>
            {foto && <img className={styles.solicitacaoThumb} src={midiaUrl(foto.url)} alt={s.titulo} />}
            <div className={styles.solicitacaoBody}>
              <div className={styles.solicitacaoTop}>
                <span className="tag tag--muted" style={{ fontSize: 11 }}>
                  {TIPO_LABEL[s.tipo]} · {s.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                </span>
                <span className="tag tag--blue">Aberta</span>
              </div>
              <p className={styles.solicitacaoTitulo}>{s.titulo}</p>
              <p className={styles.solicitacaoLocal}>📍 {s.cidade}, {s.estado}</p>
              <div className={styles.solicitacaoFooter}>
                <span className={styles.solicitacaoValor}>mín. {formatarValor(s.valorMinimo)}</span>
                {dono && <span className={styles.solicitacaoPropostas}>por {dono.nome.split(" ")[0]}</span>}
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ─── FEED DO COMPRADOR ────────────────────────────────────────────────────────
function FeedComprador({ anuncios, carregando, router }: {
  anuncios: AnuncioCard[];
  carregando: boolean;
  router: ReturnType<typeof useRouter>;
}) {
  return (
    <>
      <div className={styles.sectionHeader}>
        <p className="section-title" style={{ margin: 0 }}>Imóveis em destaque</p>
        <button className={styles.verTodas} onClick={() => router.push("/buscar")}>
          Ver todos →
        </button>
      </div>

      {carregando && <div className={styles.loadingRow}><div className={styles.spinner} /></div>}

      {!carregando && anuncios.length === 0 && (
        <div className={styles.emptyState}>
          <div className={styles.emptyIcon}>🏘️</div>
          <p className={styles.emptyTitle}>Nenhum imóvel disponível</p>
          <p className={styles.emptyDesc}>Use o Buscar para encontrar imóveis na sua região.</p>
          <button className="btn btn--primary" style={{ marginTop: 20 }} onClick={() => router.push("/buscar")}>
            Buscar imóveis
          </button>
        </div>
      )}

      {!carregando && anuncios.slice(0, 5).map((a) => {
        const foto = a.midias?.[0];
        return (
          <div key={a.id} className={styles.solicitacaoCard} onClick={() => router.push(`/anuncios/${a.id}`)}>
            {foto ? (
              <img className={styles.solicitacaoThumb} src={midiaUrl(foto.url)} alt={a.solicitacao.titulo} />
            ) : (
              <div className={`${styles.solicitacaoThumb} ${styles.thumbPlaceholder}`}>
                {TIPO_EMOJI[a.solicitacao.tipo] ?? "🏠"}
              </div>
            )}
            <div className={styles.solicitacaoBody}>
              <div className={styles.solicitacaoTop}>
                <span className="tag tag--muted" style={{ fontSize: 11 }}>
                  {TIPO_LABEL[a.solicitacao.tipo]}
                </span>
                <span className="tag tag--blue">
                  {a.solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                </span>
              </div>
              <p className={styles.solicitacaoTitulo}>{a.solicitacao.titulo}</p>
              <p className={styles.solicitacaoLocal}>📍 {a.solicitacao.cidade}, {a.solicitacao.estado}</p>
              <div className={styles.solicitacaoFooter}>
                <span className={styles.solicitacaoValor}>{formatarValor(a.valor)}</span>
                <span className={styles.solicitacaoPropostas}>♥ {a._count.interesses}</span>
              </div>
            </div>
          </div>
        );
      })}

      {!carregando && anuncios.length > 5 && (
        <button className="btn btn--outline" style={{ marginTop: 4 }} onClick={() => router.push("/buscar")}>
          Ver todos os imóveis
        </button>
      )}
    </>
  );
}

// ─── PÁGINA PRINCIPAL ─────────────────────────────────────────────────────────
export default function FeedPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [solicitacoes, setSolicitacoes] = useState<Solicitacao[]>([]);
  const [anuncios, setAnuncios] = useState<AnuncioCard[]>([]);
  const [meusAnuncios, setMeusAnuncios] = useState<AnuncioCard[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [naoLidas, setNaoLidas] = useState(0);
  const [msgsNaoLidas, setMsgsNaoLidas] = useState(0);

  useEffect(() => {
    if (!user) return;
    const isDono = user.tipo === "DONO";
    const isCorretor = user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA";
    const isComprador = user.tipo === "COMPRADOR";

    const cargas: Promise<any>[] = [];

    if (isDono || isCorretor) {
      cargas.push(
        solicitacaoService.listar().then((r) => setSolicitacoes(r.data)).catch(console.error)
      );
    }
    if (isComprador) {
      cargas.push(
        anuncioService.listar({ limit: 10 }).then((r) => setAnuncios(r.data.data)).catch(console.error)
      );
    }
    if (isCorretor) {
      cargas.push(
        anuncioService.meus().then((r) => setMeusAnuncios(r.data)).catch(console.error)
      );
    }

    cargas.push(
      notificacaoService.contagem().then((r) => setNaoLidas(r.data.naoLidas)).catch(() => {}),
      chatService.contagem().then((r) => setMsgsNaoLidas(r.data.naoLidas)).catch(() => {})
    );

    Promise.all(cargas).finally(() => setCarregando(false));
  }, [user]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  const inicial = user.nome?.charAt(0).toUpperCase() ?? "U";
  const isDono = user.tipo === "DONO";
  const isCorretor = user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA";
  const isComprador = user.tipo === "COMPRADOR";

  return (
    <div className="app-shell">
      <header className="header">
        <span className="logo">MeuImob</span>
        <div className={styles.headerRight}>
          <button
            className={styles.notifBtn}
            aria-label="Notificações"
            onClick={() => router.push("/notificacoes")}
          >
            🔔
            {naoLidas > 0 && (
              <span className={styles.notifBadge}>{naoLidas > 9 ? "9+" : naoLidas}</span>
            )}
          </button>
          <div
            className="avatar avatar--sm"
            title={user.nome}
            style={{ cursor: "pointer" }}
            onClick={() => router.push("/perfil")}
          >
            {inicial}
          </div>
        </div>
      </header>

      <main className="screen">
        <div className={styles.greeting}>
          <p className={styles.greetingLabel}>Olá,</p>
          <h2 className={styles.greetingName}>{user.nome} 👋</h2>
        </div>

        {/* Stats por tipo — clicáveis para o painel de analytics */}
        {isDono && (
          <div
            className={`stat-boxes ${styles.statBoxesClickable}`}
            onClick={() => router.push("/analytics")}
            title="Ver analytics"
          >
            <div className="stat-box">
              <div className="stat-value stat-value--blue">
                {solicitacoes.filter((s) => s.status === "ABERTA" || s.status === "EM_ANALISE").length}
              </div>
              <div className="stat-label">Ativas</div>
            </div>
            <div className="stat-box">
              <div className="stat-value stat-value--green">
                {solicitacoes.reduce((acc, s) => acc + (s._count?.propostas ?? 0), 0)}
              </div>
              <div className="stat-label">Propostas</div>
            </div>
            <div className="stat-box">
              <div className="stat-value stat-value--yellow">
                {solicitacoes.filter((s) => s.status === "ATIVA").length}
              </div>
              <div className="stat-label">No ar</div>
            </div>
            <div className={styles.analyticsHint}>📊 Ver analytics →</div>
          </div>
        )}

        {isCorretor && (
          <div
            className={`stat-boxes ${styles.statBoxesClickable}`}
            onClick={() => router.push("/analytics")}
            title="Ver analytics"
          >
            <div className="stat-box">
              <div className="stat-value stat-value--blue">{meusAnuncios.length}</div>
              <div className="stat-label">Anúncios</div>
            </div>
            <div className="stat-box">
              <div className="stat-value stat-value--green">
                {meusAnuncios.reduce((acc, a) => acc + a._count.interesses, 0)}
              </div>
              <div className="stat-label">Interesses</div>
            </div>
            <div className="stat-box">
              <div className="stat-value stat-value--yellow">
                {meusAnuncios.reduce((acc, a) => acc + a.views, 0)}
              </div>
              <div className="stat-label">Views</div>
            </div>
            <div className={styles.analyticsHint}>📊 Ver analytics →</div>
          </div>
        )}

        {isDono && (
          <FeedDono solicitacoes={solicitacoes} carregando={carregando} router={router} />
        )}
        {isCorretor && (
          <FeedCorretor
            solicitacoes={solicitacoes}
            anuncios={meusAnuncios}
            carregando={carregando}
            router={router}
          />
        )}
        {isComprador && (
          <FeedComprador anuncios={anuncios} carregando={carregando} router={router} />
        )}
      </main>

      <nav className="bottom-nav">
        {NAV.map((item) => {
          const pubHref = isCorretor ? "/anuncios/novo" : "/publicar";
          const href = item.href === "/publicar" ? pubHref : item.href;
          const isChatItem = item.href === "/chat";
          return (
            <div
              key={item.href}
              className={`nav-item ${item.href === "/feed" ? "active" : ""}`}
              onClick={() => router.push(href)}
              style={{ position: "relative" }}
            >
              <span className="nav-icon" style={{ position: "relative", display: "inline-block" }}>
                {item.icon}
                {isChatItem && msgsNaoLidas > 0 && (
                  <span className={styles.navBadge}>
                    {msgsNaoLidas > 9 ? "9+" : msgsNaoLidas}
                  </span>
                )}
              </span>
              <span>{item.label}</span>
              <div className="nav-dot" />
            </div>
          );
        })}
      </nav>
    </div>
  );
}
