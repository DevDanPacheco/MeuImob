"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  analyticsService,
  midiaUrl,
  formatarValor,
  AnalyticCorretor,
  AnalyticDono,
} from "../../services/api";
import styles from "./analytics.module.scss";

const STATUS_TAG: Record<string, string> = {
  ATIVO:    "tag tag--green",
  PAUSADO:  "tag tag--yellow",
  ABERTA:   "tag tag--blue",
  EM_ANALISE: "tag tag--yellow",
  ATIVA:    "tag tag--green",
  VENDIDO:  "tag tag--muted",
  VENDIDA:  "tag tag--muted",
  CANCELADO: "tag tag--red",
  CANCELADA: "tag tag--red",
};

const STATUS_LABEL: Record<string, string> = {
  ATIVO: "Ativo", PAUSADO: "Pausado", ABERTA: "Aberta",
  EM_ANALISE: "Em análise", ATIVA: "Ativa",
  VENDIDO: "Vendido", VENDIDA: "Encerrada",
  CANCELADO: "Cancelado", CANCELADA: "Cancelada",
};

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apto", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

export default function AnalyticsPage() {
  const { user } = useAuth();
  const router = useRouter();

  const isCorretor = user?.tipo === "CORRETOR" || user?.tipo === "IMOBILIARIA";
  const isDono = user?.tipo === "DONO";

  const [corretorData, setCorretorData] = useState<AnalyticCorretor | null>(null);
  const [donoData, setDonoData] = useState<AnalyticDono | null>(null);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    if (!user) return;
    if (isCorretor) {
      analyticsService.corretor()
        .then((r) => setCorretorData(r.data))
        .catch(console.error)
        .finally(() => setCarregando(false));
    } else if (isDono) {
      analyticsService.dono()
        .then((r) => setDonoData(r.data))
        .catch(console.error)
        .finally(() => setCarregando(false));
    } else {
      setCarregando(false);
    }
  }, [user]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (!isCorretor && !isDono) {
    router.replace("/feed");
    return null;
  }

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Analytics</span>
        <span />
      </header>

      <main className="screen">
        {carregando && (
          <div className={styles.loadingFull}><div className={styles.spinner} /></div>
        )}

        {!carregando && isCorretor && corretorData && (
          <VisaoCorretor data={corretorData} router={router} />
        )}

        {!carregando && isDono && donoData && (
          <VisaoDono data={donoData} router={router} />
        )}
      </main>
    </div>
  );
}

// ─── VISÃO DO CORRETOR ────────────────────────────────────────────────────────

function VisaoCorretor({ data, router }: { data: AnalyticCorretor; router: ReturnType<typeof useRouter> }) {
  const { totais, anuncios } = data;

  return (
    <>
      {/* Totais */}
      <div className={styles.totaisGrid}>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>👁</span>
          <span className={styles.totalVal}>{totais.views.toLocaleString("pt-BR")}</span>
          <span className={styles.totalLabel}>Views totais</span>
        </div>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>♥</span>
          <span className={styles.totalVal}>{totais.interesses}</span>
          <span className={styles.totalLabel}>Interesses</span>
        </div>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>💬</span>
          <span className={styles.totalVal}>{totais.chats}</span>
          <span className={styles.totalLabel}>Contatos</span>
        </div>
      </div>

      {/* Taxa geral */}
      {totais.views > 0 && (
        <div className={styles.taxaGeral}>
          <span className={styles.taxaLabel}>Taxa de conversão geral</span>
          <span className={styles.taxaVal}>
            {Math.round((totais.interesses / totais.views) * 100)}%
          </span>
          <span className={styles.taxaHint}>interesses / views</span>
        </div>
      )}

      {/* Lista de anúncios */}
      <p className="section-title" style={{ marginTop: 20 }}>
        Seus anúncios
        <span className={styles.secaoBadge}>{totais.ativos} ativos · {totais.anuncios} total</span>
      </p>

      {anuncios.length === 0 && (
        <div className={styles.emptyState}>
          <p className={styles.emptyIcon}>📢</p>
          <p className={styles.emptyTitle}>Nenhum anúncio ainda</p>
          <p className={styles.emptyDesc}>Publique seu primeiro anúncio para ver os dados aqui.</p>
          <button className="btn btn--primary" style={{ marginTop: 16 }}
            onClick={() => router.push("/anuncios/novo")}>
            Criar anúncio
          </button>
        </div>
      )}

      {anuncios.map((a, i) => {
        const foto = a.midias[0];
        const maxViews = anuncios[0]?.views || 1;
        const barraViews = Math.round((a.views / maxViews) * 100);

        return (
          <div
            key={a.id}
            className={styles.anuncioCard}
            onClick={() => router.push(`/anuncios/${a.id}`)}
          >
            {/* Rank */}
            <div className={styles.rankBadge}>#{i + 1}</div>

            <div className={styles.anuncioTop}>
              {foto ? (
                <img className={styles.anuncioThumb} src={midiaUrl(foto.url)} alt={a.solicitacao.titulo} />
              ) : (
                <div className={styles.anuncioThumbEmpty}>🏠</div>
              )}
              <div className={styles.anuncioInfo}>
                <p className={styles.anuncioTitulo}>{a.solicitacao.titulo}</p>
                <p className={styles.anuncioLocal}>
                  {TIPO_LABEL[a.solicitacao.tipo]} · 📍 {a.solicitacao.cidade}
                </p>
                <div className={styles.anuncioMeta}>
                  <span className={STATUS_TAG[a.status] ?? "tag tag--muted"}>
                    {STATUS_LABEL[a.status] ?? a.status}
                  </span>
                  <span className={styles.anuncioValor}>{formatarValor(a.valor)}</span>
                </div>
              </div>
            </div>

            {/* Stats */}
            <div className={styles.statsRow}>
              <div className={styles.statItem}>
                <span className={styles.statNum}>{a.views.toLocaleString("pt-BR")}</span>
                <span className={styles.statLbl}>Views</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>{a.interesses}</span>
                <span className={styles.statLbl}>Interesses</span>
              </div>
              <div className={styles.statItem}>
                <span className={styles.statNum}>{a.chats}</span>
                <span className={styles.statLbl}>Contatos</span>
              </div>
              <div className={styles.statItem}>
                <span className={`${styles.statNum} ${styles.statConv}`}>{a.taxaConversao}%</span>
                <span className={styles.statLbl}>Conversão</span>
              </div>
            </div>

            {/* Barra de views relativa ao melhor anúncio */}
            <div className={styles.barraWrap}>
              <div className={styles.barraFundo}>
                <div className={styles.barraPreenchida} style={{ width: `${barraViews}%` }} />
              </div>
            </div>
          </div>
        );
      })}
    </>
  );
}

// ─── VISÃO DO DONO ────────────────────────────────────────────────────────────

function VisaoDono({ data, router }: { data: AnalyticDono; router: ReturnType<typeof useRouter> }) {
  const { totais, solicitacoes } = data;

  return (
    <>
      {/* Totais */}
      <div className={styles.totaisGrid}>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>👁</span>
          <span className={styles.totalVal}>{totais.views.toLocaleString("pt-BR")}</span>
          <span className={styles.totalLabel}>Views totais</span>
        </div>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>♥</span>
          <span className={styles.totalVal}>{totais.interesses}</span>
          <span className={styles.totalLabel}>Interessados</span>
        </div>
        <div className={styles.totalCard}>
          <span className={styles.totalIcon}>📢</span>
          <span className={styles.totalVal}>{totais.corretores}</span>
          <span className={styles.totalLabel}>Corretores</span>
        </div>
      </div>

      {/* Resumo */}
      <div className={styles.resumoBadges}>
        <span className={styles.resumoBadge}>
          {totais.ativas} ativo{totais.ativas !== 1 ? "s" : ""}
        </span>
        <span className={styles.resumoBadge}>
          {totais.solicitacoes} solicitaç{totais.solicitacoes !== 1 ? "ões" : "ão"}
        </span>
      </div>

      {/* Solicitações */}
      <p className="section-title" style={{ marginTop: 20 }}>Seus imóveis</p>

      {solicitacoes.length === 0 && (
        <div className={styles.emptyState}>
          <p className={styles.emptyIcon}>🏘️</p>
          <p className={styles.emptyTitle}>Nenhuma solicitação ainda</p>
          <p className={styles.emptyDesc}>Publique seu imóvel para acompanhar o desempenho aqui.</p>
          <button className="btn btn--primary" style={{ marginTop: 16 }}
            onClick={() => router.push("/publicar")}>
            Publicar imóvel
          </button>
        </div>
      )}

      {solicitacoes.map((sol) => (
        <div key={sol.id} className={styles.solCard}>
          {/* Header da solicitação */}
          <div
            className={styles.solHeader}
            onClick={() => router.push(`/minhas-solicitacoes/${sol.id}`)}
          >
            {sol.midia ? (
              <img className={styles.solThumb} src={midiaUrl(sol.midia.url)} alt={sol.titulo} />
            ) : (
              <div className={styles.solThumbEmpty}>🏠</div>
            )}
            <div className={styles.solInfo}>
              <p className={styles.solTitulo}>{sol.titulo}</p>
              <p className={styles.solLocal}>
                {TIPO_LABEL[sol.tipo]} · 📍 {sol.cidade}, {sol.estado}
              </p>
              <span className={STATUS_TAG[sol.status] ?? "tag tag--muted"}>
                {STATUS_LABEL[sol.status] ?? sol.status}
              </span>
            </div>
          </div>

          {/* Stats agregados */}
          <div className={styles.statsRow} style={{ marginTop: 12 }}>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{sol.totalViews.toLocaleString("pt-BR")}</span>
              <span className={styles.statLbl}>Views</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{sol.totalInteresses}</span>
              <span className={styles.statLbl}>Interessados</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{sol.anuncios.length}</span>
              <span className={styles.statLbl}>Corretores</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statNum}>{sol.totalPropostas}</span>
              <span className={styles.statLbl}>Propostas</span>
            </div>
          </div>

          {/* Breakdown por corretor */}
          {sol.anuncios.length > 0 && (
            <div className={styles.corretoresList}>
              <p className={styles.corretoresTitle}>Desempenho por corretor</p>
              {sol.anuncios.map((a) => (
                <div
                  key={a.id}
                  className={styles.corretorRow}
                  onClick={() => router.push(`/anuncios/${a.id}`)}
                >
                  <div className="avatar avatar--sm">
                    {a.corretor.nome.charAt(0).toUpperCase()}
                  </div>
                  <div className={styles.corretorRowInfo}>
                    <div className={styles.corretorRowTop}>
                      <span className={styles.corretorNome}>
                        {a.corretor.nome}
                        {a.corretor.creciVerified && (
                          <span className={styles.verificado}>✓</span>
                        )}
                      </span>
                      <span className={STATUS_TAG[a.status] ?? "tag tag--muted"} style={{ fontSize: 10 }}>
                        {STATUS_LABEL[a.status] ?? a.status}
                      </span>
                    </div>
                    {/* Barra comparativa de views */}
                    <div className={styles.barraWrap} style={{ marginTop: 6, marginBottom: 4 }}>
                      <div className={styles.barraFundo}>
                        <div
                          className={styles.barraPreenchida}
                          style={{ width: `${a.percentualViews}%` }}
                        />
                      </div>
                    </div>
                    <div className={styles.corretorStats}>
                      <span>👁 {a.views.toLocaleString("pt-BR")} views</span>
                      <span>♥ {a.interesses} interesses</span>
                      <span>{formatarValor(a.valor)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {sol.anuncios.length === 0 && (
            <p className={styles.semAnuncios}>
              Nenhum corretor publicou anúncio ainda para este imóvel.
            </p>
          )}
        </div>
      ))}
    </>
  );
}
