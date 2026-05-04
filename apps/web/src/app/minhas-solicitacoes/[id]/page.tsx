"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import {
  solicitacaoService,
  propostaService,
  midiaUrl,
  formatarValor,
  SolicitacaoDetalhe,
  PropostaResumo,
} from "../../../services/api";
import styles from "./detalhe.module.scss";

const STATUS_CONFIG: Record<string, { label: string; tag: string }> = {
  ABERTA:     { label: "Aberta",     tag: "tag tag--blue" },
  EM_ANALISE: { label: "Em análise", tag: "tag tag--yellow" },
  ATIVA:      { label: "Ativa",      tag: "tag tag--green" },
  VENDIDA:    { label: "Encerrada",  tag: "tag tag--muted" },
  CANCELADA:  { label: "Cancelada",  tag: "tag tag--red" },
};

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apartamento", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

function calcularContagem(expiresAt: string): string {
  const diff = new Date(expiresAt).getTime() - Date.now();
  if (diff <= 0) return "Janela encerrada";
  const h = Math.floor(diff / (1000 * 60 * 60));
  const m = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  return `${h}h ${m}m restantes`;
}

export default function DetalheSolicitacaoPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [solicitacao, setSolicitacao] = useState<SolicitacaoDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [fotoAtiva, setFotoAtiva] = useState(0);

  // Cancelar solicitação
  const [cancelando, setCancelando] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [erroCancelar, setErroCancelar] = useState("");

  // Aceitar/Recusar proposta
  const [acaoId, setAcaoId] = useState<string | null>(null); // proposta em processamento
  const [erroAcao, setErroAcao] = useState<Record<string, string>>({});

  // Contagem regressiva 48h
  const [contagem, setContagem] = useState("");

  useEffect(() => {
    if (!id) return;
    solicitacaoService
      .buscar(id)
      .then((res) => {
        setSolicitacao(res.data);
        if (res.data.expiresAt) {
          setContagem(calcularContagem(res.data.expiresAt));
        }
      })
      .catch(() => router.replace("/minhas-solicitacoes"))
      .finally(() => setCarregando(false));
  }, [id]);

  // Atualiza contador a cada minuto enquanto a janela estiver aberta
  useEffect(() => {
    if (!solicitacao?.expiresAt) return;
    const timer = setInterval(() => {
      setContagem(calcularContagem(solicitacao.expiresAt!));
    }, 60_000);
    return () => clearInterval(timer);
  }, [solicitacao?.expiresAt]);

  const atualizarProposta = useCallback((propostaAtualizada: PropostaResumo) => {
    setSolicitacao((s) => {
      if (!s) return s;
      return {
        ...s,
        propostas: s.propostas.map((p) =>
          p.id === propostaAtualizada.id ? { ...p, ...propostaAtualizada } : p
        ),
      };
    });
  }, []);

  async function handleAceitar(propostaId: string) {
    setAcaoId(propostaId);
    setErroAcao((e) => ({ ...e, [propostaId]: "" }));
    try {
      const res = await propostaService.aceitar(propostaId);
      atualizarProposta(res.data);
    } catch (err: any) {
      setErroAcao((e) => ({
        ...e,
        [propostaId]: err.response?.data?.error ?? "Erro ao aceitar",
      }));
    } finally {
      setAcaoId(null);
    }
  }

  async function handleRecusar(propostaId: string) {
    setAcaoId(propostaId);
    setErroAcao((e) => ({ ...e, [propostaId]: "" }));
    try {
      const res = await propostaService.recusar(propostaId);
      atualizarProposta(res.data);
    } catch (err: any) {
      setErroAcao((e) => ({
        ...e,
        [propostaId]: err.response?.data?.error ?? "Erro ao recusar",
      }));
    } finally {
      setAcaoId(null);
    }
  }

  async function handleCancelar() {
    if (!solicitacao) return;
    setCancelando(true);
    setErroCancelar("");
    try {
      await solicitacaoService.cancelar(solicitacao.id);
      setSolicitacao((s) => s ? { ...s, status: "CANCELADA" } : s);
      setConfirmando(false);
    } catch (err: any) {
      setErroCancelar(err.response?.data?.error ?? "Erro ao cancelar");
    } finally {
      setCancelando(false);
    }
  }

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (carregando) {
    return (
      <div className="app-shell">
        <div className={styles.loadingFull}><div className={styles.spinner} /></div>
      </div>
    );
  }

  if (!solicitacao) return null;

  const status = STATUS_CONFIG[solicitacao.status] ?? { label: solicitacao.status, tag: "tag tag--muted" };
  const fotos = solicitacao.midias.filter((m) => m.tipo === "image");
  const podeCancel = !["CANCELADA", "VENDIDA"].includes(solicitacao.status);
  const janelaAberta = solicitacao.expiresAt
    ? new Date(solicitacao.expiresAt).getTime() > Date.now()
    : solicitacao.status === "EM_ANALISE";

  const propostasPendentes  = solicitacao.propostas.filter((p) => p.status === "PENDENTE");
  const propostasResolvidas = solicitacao.propostas.filter((p) => p.status !== "PENDENTE");

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Detalhes</span>
        <span className={status.tag}>{status.label}</span>
      </header>

      <main className="screen">
        {/* Galeria */}
        {fotos.length > 0 ? (
          <div className={styles.galeria}>
            <img
              className={styles.galeriaFoto}
              src={midiaUrl(fotos[fotoAtiva].url)}
              alt={`foto ${fotoAtiva + 1}`}
            />
            {fotos.length > 1 && (
              <div className={styles.galeriaDots}>
                {fotos.map((_, i) => (
                  <button
                    key={i}
                    className={`${styles.dot} ${i === fotoAtiva ? styles.dotActive : ""}`}
                    onClick={() => setFotoAtiva(i)}
                  />
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className={styles.semFoto}>🏠</div>
        )}

        {/* Info principal */}
        <div className={styles.infoCard}>
          <div className={styles.tipoRow}>
            <span className="tag tag--muted">
              {TIPO_LABEL[solicitacao.tipo]} · {solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
            </span>
            <span className={styles.data}>{formatarData(solicitacao.createdAt)}</span>
          </div>
          <h1 className={styles.titulo}>{solicitacao.titulo}</h1>
          <p className={styles.localizacao}>
            📍 {solicitacao.endereco}, {solicitacao.cidade} — {solicitacao.estado}
          </p>
          <p className={styles.valorMinimo}>
            Valor mínimo: <strong>{formatarValor(solicitacao.valorMinimo)}</strong>
          </p>
        </div>

        {/* Janela de 48h */}
        {solicitacao.status === "EM_ANALISE" && solicitacao.expiresAt && (
          <div className={`${styles.janelaBox} ${janelaAberta ? styles.janelaAberta : styles.janelaExpirada}`}>
            <span className={styles.janelaIcon}>{janelaAberta ? "⏱" : "⏰"}</span>
            <div>
              <p className={styles.janelaTitle}>
                {janelaAberta ? "Janela de avaliação aberta" : "Janela encerrada"}
              </p>
              <p className={styles.janelaDesc}>
                {janelaAberta
                  ? `${contagem} para aceitar ou recusar corretores`
                  : "O prazo de 48h passou, mas você ainda pode gerenciar as propostas."}
              </p>
            </div>
          </div>
        )}

        {/* Características */}
        <div className={styles.infoCard}>
          <p className="section-title">Características</p>
          <div className={styles.caracteristicas}>
            <div className={styles.carac}>
              <span className={styles.caracVal}>{solicitacao.area} m²</span>
              <span className={styles.caracLabel}>Área</span>
            </div>
            {solicitacao.quartos != null && (
              <div className={styles.carac}>
                <span className={styles.caracVal}>{solicitacao.quartos}</span>
                <span className={styles.caracLabel}>Quartos</span>
              </div>
            )}
            {solicitacao.banheiros != null && (
              <div className={styles.carac}>
                <span className={styles.caracVal}>{solicitacao.banheiros}</span>
                <span className={styles.caracLabel}>Banheiros</span>
              </div>
            )}
            {solicitacao.vagas != null && (
              <div className={styles.carac}>
                <span className={styles.caracVal}>{solicitacao.vagas}</span>
                <span className={styles.caracLabel}>Vagas</span>
              </div>
            )}
          </div>
        </div>

        {/* Descrição */}
        <div className={styles.infoCard}>
          <p className="section-title">Descrição</p>
          <p className={styles.descricao}>{solicitacao.descricao}</p>
        </div>

        {/* ─── PROPOSTAS PENDENTES ─── */}
        {propostasPendentes.length > 0 && (
          <div className={styles.infoCard}>
            <div className={styles.propostasHeader}>
              <p className="section-title" style={{ marginBottom: 0 }}>
                Aguardando decisão
              </p>
              <span className={styles.propCount}>{propostasPendentes.length}</span>
            </div>
            <p className={styles.propostasHint}>
              Aceite os corretores que você quer autorizar a anunciar seu imóvel.
            </p>

            {propostasPendentes.map((p) => (
              <PropostaCard
                key={p.id}
                proposta={p}
                modo="pendente"
                loading={acaoId === p.id}
                erro={erroAcao[p.id]}
                onAceitar={() => handleAceitar(p.id)}
                onRecusar={() => handleRecusar(p.id)}
              />
            ))}
          </div>
        )}

        {/* ─── PROPOSTAS RESOLVIDAS ─── */}
        {propostasResolvidas.length > 0 && (
          <div className={styles.infoCard}>
            <div className={styles.propostasHeader}>
              <p className="section-title" style={{ marginBottom: 0 }}>Propostas avaliadas</p>
              <span className={styles.propCount}>{propostasResolvidas.length}</span>
            </div>

            {propostasResolvidas.map((p) => (
              <PropostaCard
                key={p.id}
                proposta={p}
                modo="resolvida"
                loading={false}
                erro=""
              />
            ))}
          </div>
        )}

        {/* Nenhuma proposta */}
        {solicitacao.propostas.length === 0 && (
          <div className={styles.infoCard}>
            <p className="section-title">Propostas recebidas</p>
            <p className={styles.semPropostas}>
              Nenhuma proposta ainda. Corretores poderão enviar propostas em breve.
            </p>
          </div>
        )}

        {/* Cancelar solicitação */}
        {podeCancel && (
          <div className={styles.cancelarArea}>
            {!confirmando ? (
              <button
                className={styles.cancelarBtn}
                onClick={() => setConfirmando(true)}
              >
                Cancelar solicitação
              </button>
            ) : (
              <div className={styles.confirmBox}>
                <p className={styles.confirmText}>
                  Tem certeza? Corretores que já enviaram propostas serão notificados.
                </p>
                {erroCancelar && <p className={styles.erroInline}>{erroCancelar}</p>}
                <div className={styles.confirmBtns}>
                  <button className="btn btn--outline btn--small" onClick={() => setConfirmando(false)}>
                    Não
                  </button>
                  <button
                    className={styles.confirmarCancelarBtn}
                    onClick={handleCancelar}
                    disabled={cancelando}
                  >
                    {cancelando ? "Cancelando..." : "Sim, cancelar"}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}

// ─── COMPONENTE DE CARD DE PROPOSTA ───────────────────────────────────────────

interface PropostaCardProps {
  proposta: PropostaResumo;
  modo: "pendente" | "resolvida";
  loading: boolean;
  erro: string;
  onAceitar?: () => void;
  onRecusar?: () => void;
}

const PROPOSTA_STATUS_TAG: Record<string, string> = {
  PENDENTE:  "tag tag--yellow",
  ACEITA:    "tag tag--green",
  RECUSADA:  "tag tag--red",
  CANCELADA: "tag tag--muted",
};

const PROPOSTA_STATUS_LABEL: Record<string, string> = {
  PENDENTE:  "Pendente",
  ACEITA:    "Aceita ✓",
  RECUSADA:  "Recusada",
  CANCELADA: "Cancelada",
};

function PropostaCard({ proposta, modo, loading, erro, onAceitar, onRecusar }: PropostaCardProps) {
  return (
    <div className={`${styles.propostaCard} ${modo === "resolvida" ? styles.propostaResolvida : ""}`}>
      <div className={styles.propostaTop}>
        <div className="avatar avatar--md">
          {proposta.corretor.nome.charAt(0).toUpperCase()}
        </div>
        <div className={styles.propostaInfo}>
          <div className={styles.propostaNome}>
            {proposta.corretor.nome}
            {proposta.corretor.creciVerified && (
              <span className={styles.verificado} title="CRECI Verificado">✓</span>
            )}
          </div>
          <div className={styles.propostaCidade}>{proposta.corretor.cidade}</div>
        </div>
        <span className={PROPOSTA_STATUS_TAG[proposta.status] ?? "tag tag--muted"}>
          {PROPOSTA_STATUS_LABEL[proposta.status] ?? proposta.status}
        </span>
      </div>

      <div className={styles.propostaValores}>
        <div>
          <div className={styles.valorLabel}>Valor anunciado</div>
          <div className={styles.valorVal}>{formatarValor(proposta.valor)}</div>
        </div>
        <div>
          <div className={styles.valorLabel}>Comissão</div>
          <div className={styles.valorVal}>{proposta.comissao}%</div>
        </div>
      </div>

      {proposta.mensagem && (
        <p className={styles.propostaMensagem}>&ldquo;{proposta.mensagem}&rdquo;</p>
      )}

      {erro && <p className={styles.erroAcao}>{erro}</p>}

      {modo === "pendente" && (
        <div className={styles.propostaBtns}>
          <button
            className={styles.btnRecusar}
            onClick={onRecusar}
            disabled={loading}
          >
            {loading ? "..." : "Recusar"}
          </button>
          <button
            className={styles.btnAceitar}
            onClick={onAceitar}
            disabled={loading}
          >
            {loading ? "..." : "Aceitar"}
          </button>
        </div>
      )}

      {proposta.status === "ACEITA" && (
        <div className={styles.aceitoInfo}>
          <span className={styles.aceitoIcon}>🎉</span>
          <span>Corretor autorizado a publicar o anúncio</span>
        </div>
      )}
    </div>
  );
}
