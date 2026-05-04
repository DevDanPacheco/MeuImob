"use client";
import { useEffect, useState } from "react";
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
import styles from "./solicitacao.module.scss";

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apartamento", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

const STATUS_TAG: Record<string, string> = {
  ABERTA:     "tag tag--blue",
  EM_ANALISE: "tag tag--yellow",
  ATIVA:      "tag tag--green",
  VENDIDA:    "tag tag--muted",
  CANCELADA:  "tag tag--red",
};

const STATUS_PROPOSTA: Record<string, { label: string; tag: string }> = {
  PENDENTE:  { label: "Aguardando resposta", tag: "tag tag--yellow" },
  ACEITA:    { label: "Proposta aceita!",    tag: "tag tag--green" },
  RECUSADA:  { label: "Proposta recusada",   tag: "tag tag--red" },
  CANCELADA: { label: "Cancelada",           tag: "tag tag--muted" },
};

export default function SolicitacaoPublicaPage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [solicitacao, setSolicitacao] = useState<SolicitacaoDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [fotoAtiva, setFotoAtiva] = useState(0);

  // Proposta que o corretor enviou (se houver)
  const [minhaProposta, setMinhaProposta] = useState<PropostaResumo | null>(null);

  // Formulário de proposta
  const [mostrarForm, setMostrarForm] = useState(false);
  const [valorProp, setValorProp] = useState("");
  const [comissaoProp, setComissaoProp] = useState("3");
  const [mensagemProp, setMensagemProp] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erroProp, setErroProp] = useState("");

  useEffect(() => {
    if (!id) return;
    solicitacaoService
      .buscar(id)
      .then((res) => {
        setSolicitacao(res.data);
        // Verifica se o corretor já enviou proposta para esta solicitação
        if (user && (user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA")) {
          const minha = res.data.propostas.find((p) => p.corretor.id === user.id);
          if (minha) setMinhaProposta(minha);
        }
      })
      .catch(() => router.replace("/feed"))
      .finally(() => setCarregando(false));
  }, [id, user]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  async function handleEnviarProposta(e: React.FormEvent) {
    e.preventDefault();
    if (!solicitacao) return;

    const valorNum = parseFloat(valorProp);
    if (!valorProp || isNaN(valorNum)) {
      setErroProp("Informe o valor");
      return;
    }
    if (valorNum < solicitacao.valorMinimo) {
      setErroProp(`Valor mínimo: ${formatarValor(solicitacao.valorMinimo)}`);
      return;
    }

    setEnviando(true);
    setErroProp("");
    try {
      const res = await propostaService.enviar({
        solicitacaoId: solicitacao.id,
        valor: valorNum,
        comissao: parseFloat(comissaoProp),
        mensagem: mensagemProp || undefined,
      });
      setMinhaProposta(res.data);
      setMostrarForm(false);
    } catch (err: any) {
      setErroProp(
        err.response?.data?.errors?.[0]?.msg ??
        err.response?.data?.error ??
        "Erro ao enviar proposta"
      );
    } finally {
      setEnviando(false);
    }
  }

  if (carregando) {
    return (
      <div className="app-shell">
        <div className={styles.loadingFull}>
          <div className={styles.spinner} />
        </div>
      </div>
    );
  }

  if (!solicitacao) return null;

  const fotos = solicitacao.midias.filter((m) => m.tipo === "image");
  const isCorretorOuImob = user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA";
  const podePropora =
    isCorretorOuImob &&
    ["ABERTA", "EM_ANALISE"].includes(solicitacao.status) &&
    !minhaProposta;

  const podeAnunciar =
    isCorretorOuImob &&
    (minhaProposta?.status === "ACEITA" || ["ABERTA", "EM_ANALISE", "ATIVA"].includes(solicitacao.status));

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Detalhes do imóvel</span>
        <span className={STATUS_TAG[solicitacao.status] ?? "tag tag--muted"}>
          {solicitacao.status.replace("_", " ")}
        </span>
      </header>

      <main className="screen">
        {/* Galeria */}
        {fotos.length > 0 ? (
          <div className={styles.galeria}>
            <img
              className={styles.galeriaFoto}
              src={midiaUrl(fotos[fotoAtiva].url)}
              alt={solicitacao.titulo}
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

        {/* Cabeçalho */}
        <div className={styles.infoCard}>
          <div className={styles.tipoRow}>
            <span className="tag tag--muted">
              {TIPO_LABEL[solicitacao.tipo]} · {solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
            </span>
          </div>
          <h1 className={styles.titulo}>{solicitacao.titulo}</h1>
          <p className={styles.local}>📍 {solicitacao.endereco}, {solicitacao.cidade} — {solicitacao.estado}</p>
          <p className={styles.valorMinimo}>
            Valor mínimo: <strong>{formatarValor(solicitacao.valorMinimo)}</strong>
          </p>
        </div>

        {/* Características */}
        <div className={styles.infoCard}>
          <p className="section-title">Características</p>
          <div className={styles.caracGrid}>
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

        {/* Status da proposta do corretor */}
        {minhaProposta && (
          <div className={styles.infoCard}>
            <p className="section-title">Minha proposta</p>
            <div className={styles.minhaPropostaBox}>
              <div className={styles.propRow}>
                <div>
                  <div className={styles.propLabel}>Valor anunciado</div>
                  <div className={styles.propVal}>{formatarValor(minhaProposta.valor)}</div>
                </div>
                <div>
                  <div className={styles.propLabel}>Comissão</div>
                  <div className={styles.propVal}>{minhaProposta.comissao}%</div>
                </div>
                <span className={STATUS_PROPOSTA[minhaProposta.status]?.tag ?? "tag tag--muted"}>
                  {STATUS_PROPOSTA[minhaProposta.status]?.label ?? minhaProposta.status}
                </span>
              </div>
              {minhaProposta.mensagem && (
                <p className={styles.propMensagem}>&ldquo;{minhaProposta.mensagem}&rdquo;</p>
              )}
              {minhaProposta.status === "ACEITA" && (
                <button
                  className="btn btn--primary btn--small"
                  style={{ marginTop: 14, width: "auto" }}
                  onClick={() => router.push(`/anuncios/novo?solicitacao=${solicitacao.id}`)}
                >
                  Criar anúncio agora →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Formulário de proposta */}
        {isCorretorOuImob && (
          <div className={styles.infoCard}>
            <p className="section-title">
              {podePropora ? "Enviar proposta" : minhaProposta ? "Proposta enviada" : "Propostas"}
            </p>

            {!podePropora && !minhaProposta && (
              <p className={styles.semProposta}>
                {["CANCELADA", "VENDIDA"].includes(solicitacao.status)
                  ? "Esta solicitação não está mais disponível."
                  : "Você não pode enviar proposta no momento."}
              </p>
            )}

            {podePropora && !mostrarForm && (
              <button
                className="btn btn--primary"
                onClick={() => {
                  setMostrarForm(true);
                  setValorProp(String(solicitacao.valorMinimo));
                }}
              >
                Enviar proposta
              </button>
            )}

            {podePropora && mostrarForm && (
              <form onSubmit={handleEnviarProposta} className={styles.formProposta}>
                <div className={styles.formRow}>
                  <div className={styles.formField}>
                    <label>Valor anunciado (R$)</label>
                    <input
                      type="number"
                      placeholder={String(solicitacao.valorMinimo)}
                      value={valorProp}
                      min={solicitacao.valorMinimo}
                      onChange={(e) => setValorProp(e.target.value)}
                      required
                    />
                  </div>
                  <div className={styles.formField}>
                    <label>Comissão (%)</label>
                    <input
                      type="number"
                      placeholder="3"
                      value={comissaoProp}
                      min="0"
                      max="100"
                      step="0.5"
                      onChange={(e) => setComissaoProp(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <textarea
                  className={styles.textarea}
                  placeholder="Mensagem para o dono (apresente-se, destaque sua experiência...)"
                  value={mensagemProp}
                  onChange={(e) => setMensagemProp(e.target.value)}
                  rows={3}
                />
                {erroProp && <p className={styles.erroProp}>{erroProp}</p>}
                <div className={styles.formActions}>
                  <button
                    type="button"
                    className="btn btn--outline btn--small"
                    onClick={() => { setMostrarForm(false); setErroProp(""); }}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="btn btn--primary btn--small"
                    disabled={enviando}
                    style={{ width: "auto", opacity: enviando ? 0.6 : 1 }}
                  >
                    {enviando ? "Enviando..." : "Enviar proposta"}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Botão criar anúncio (mesmo sem proposta aceita, nesta fase) */}
        {isCorretorOuImob && podeAnunciar && !minhaProposta && (
          <button
            className="btn btn--outline"
            style={{ marginBottom: 24 }}
            onClick={() => router.push(`/anuncios/novo?solicitacao=${solicitacao.id}`)}
          >
            Criar anúncio para este imóvel →
          </button>
        )}
      </main>
    </div>
  );
}
