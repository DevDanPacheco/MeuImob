"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import {
  propostaService,
  midiaUrl,
  formatarValor,
  PropostaComSolicitacao,
} from "../../services/api";
import styles from "./propostas.module.scss";

const STATUS_TAG: Record<string, string> = {
  PENDENTE:  "tag tag--yellow",
  ACEITA:    "tag tag--green",
  RECUSADA:  "tag tag--red",
  CANCELADA: "tag tag--muted",
};

const STATUS_LABEL: Record<string, string> = {
  PENDENTE:  "Pendente",
  ACEITA:    "Aceita ✓",
  RECUSADA:  "Recusada",
  CANCELADA: "Cancelada",
};

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apto", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export default function MinhasPropostasPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [propostas, setPropostas] = useState<PropostaComSolicitacao[]>([]);
  const [carregando, setCarregando] = useState(true);

  useEffect(() => {
    propostaService
      .listar()
      .then((res) => setPropostas(res.data as PropostaComSolicitacao[]))
      .catch(console.error)
      .finally(() => setCarregando(false));
  }, []);

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (user.tipo !== "CORRETOR" && user.tipo !== "IMOBILIARIA") {
    router.replace("/feed");
    return null;
  }

  const pendentes  = propostas.filter((p) => p.status === "PENDENTE");
  const aceitas    = propostas.filter((p) => p.status === "ACEITA");
  const resolvidas = propostas.filter((p) => p.status === "RECUSADA" || p.status === "CANCELADA");

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Minhas propostas</span>
        <span />
      </header>

      <main className="screen">
        {carregando && (
          <div className={styles.loadingFull}><div className={styles.spinner} /></div>
        )}

        {!carregando && propostas.length === 0 && (
          <div className={styles.emptyState}>
            <div className={styles.emptyIcon}>📋</div>
            <p className={styles.emptyTitle}>Nenhuma proposta ainda</p>
            <p className={styles.emptyDesc}>
              Encontre imóveis e envie propostas para os donos.
            </p>
            <button
              className="btn btn--primary"
              style={{ marginTop: 20 }}
              onClick={() => router.push("/buscar")}
            >
              Buscar imóveis
            </button>
          </div>
        )}

        {/* ─── PENDENTES ─── */}
        {pendentes.length > 0 && (
          <>
            <div className={styles.groupHeader}>
              <p className="section-title" style={{ margin: 0 }}>Aguardando resposta</p>
              <span className={styles.badge}>{pendentes.length}</span>
            </div>
            {pendentes.map((p) => (
              <PropostaItem key={p.id} proposta={p} router={router} />
            ))}
          </>
        )}

        {/* ─── ACEITAS ─── */}
        {aceitas.length > 0 && (
          <>
            <div className={styles.groupHeader} style={{ marginTop: pendentes.length > 0 ? 8 : 0 }}>
              <p className="section-title" style={{ margin: 0 }}>Propostas aceitas</p>
              <span className={styles.badge} style={{ background: "rgba(0,214,143,0.15)", color: "var(--green, #00D68F)" }}>
                {aceitas.length}
              </span>
            </div>
            {aceitas.map((p) => (
              <PropostaItem key={p.id} proposta={p} router={router} />
            ))}
          </>
        )}

        {/* ─── RECUSADAS / CANCELADAS ─── */}
        {resolvidas.length > 0 && (
          <>
            <div className={styles.groupHeader} style={{ marginTop: 8 }}>
              <p className="section-title" style={{ margin: 0 }}>Encerradas</p>
              <span className={styles.badge}>{resolvidas.length}</span>
            </div>
            {resolvidas.map((p) => (
              <PropostaItem key={p.id} proposta={p} router={router} />
            ))}
          </>
        )}
      </main>
    </div>
  );
}

// ─── ITEM ─────────────────────────────────────────────────────────────────────

function PropostaItem({
  proposta,
  router,
}: {
  proposta: PropostaComSolicitacao;
  router: ReturnType<typeof useRouter>;
}) {
  const { solicitacao: sol } = proposta;
  const foto = sol.midias?.[0];
  const podeAnunciar = proposta.status === "ACEITA" &&
    !["CANCELADA", "VENDIDA"].includes(sol.status);

  return (
    <div className={`${styles.card} ${proposta.status === "RECUSADA" || proposta.status === "CANCELADA" ? styles.cardMuted : ""}`}>
      <div className={styles.cardTop}>
        {foto ? (
          <img className={styles.thumb} src={midiaUrl(foto.url)} alt={sol.titulo} />
        ) : (
          <div className={styles.thumbEmpty}>🏠</div>
        )}
        <div className={styles.cardInfo}>
          <div className={styles.cardTipo}>
            {TIPO_LABEL[sol.tipo]} · {sol.finalidade === "VENDA" ? "Venda" : "Aluguel"}
          </div>
          <p className={styles.cardTitulo}>{sol.titulo}</p>
          <p className={styles.cardLocal}>📍 {sol.cidade}, {sol.estado}</p>
        </div>
        <span className={STATUS_TAG[proposta.status] ?? "tag tag--muted"}>
          {STATUS_LABEL[proposta.status] ?? proposta.status}
        </span>
      </div>

      <div className={styles.valores}>
        <div>
          <div className={styles.valorLabel}>Sua oferta</div>
          <div className={styles.valorVal}>{formatarValor(proposta.valor)}</div>
        </div>
        <div>
          <div className={styles.valorLabel}>Comissão</div>
          <div className={styles.valorVal}>{proposta.comissao}%</div>
        </div>
        <div>
          <div className={styles.valorLabel}>Enviada em</div>
          <div className={styles.valorVal} style={{ fontSize: 13 }}>{formatarData(proposta.createdAt)}</div>
        </div>
      </div>

      {proposta.mensagem && (
        <p className={styles.mensagem}>&ldquo;{proposta.mensagem}&rdquo;</p>
      )}

      <div className={styles.cardActions}>
        <button
          className="btn btn--outline btn--small"
          onClick={() => router.push(`/solicitacoes/${sol.id}`)}
        >
          Ver imóvel
        </button>
        {podeAnunciar && (
          <button
            className={styles.btnAnunciar}
            onClick={() => router.push(`/anuncios/novo?solicitacao=${sol.id}`)}
          >
            Criar anúncio →
          </button>
        )}
      </div>
    </div>
  );
}
