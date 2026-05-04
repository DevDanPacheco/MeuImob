"use client";
import { useState, useRef, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import {
  anuncioService,
  propostaService,
  midiaUrl,
  formatarValor,
  PropostaComSolicitacao,
} from "../../../services/api";

type SolicitacaoParaAnuncio = PropostaComSolicitacao["solicitacao"];
import styles from "./novo.module.scss";

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apartamento", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

function NovoAnuncioForm() {
  const { user } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const solicitacaoIdParam = searchParams.get("solicitacao");

  const [propostas, setPropostas] = useState<PropostaComSolicitacao[]>([]);
  const [carregandoSol, setCarregandoSol] = useState(true);
  const [solicitacaoId, setSolicitacaoId] = useState(solicitacaoIdParam ?? "");
  const [solicitacaoSel, setSolicitacaoSel] = useState<SolicitacaoParaAnuncio | null>(null);

  const [valor, setValor] = useState("");
  const [comissao, setComissao] = useState("3");
  const [descricao, setDescricao] = useState("");
  const [usarMidiasDono, setUsarMidiasDono] = useState(false);
  const [fotos, setFotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Carrega propostas aceitas do corretor — só essas permitem criar anúncio
  useEffect(() => {
    propostaService
      .listar()
      .then((res) => {
        const aceitas = (res.data as PropostaComSolicitacao[]).filter(
          (p) => p.status === "ACEITA" && !["CANCELADA", "VENDIDA"].includes(p.solicitacao.status)
        );
        setPropostas(aceitas);
        if (solicitacaoIdParam) {
          const found = aceitas.find((p) => p.solicitacao.id === solicitacaoIdParam);
          if (found) setSolicitacaoSel(found.solicitacao);
        }
      })
      .catch(console.error)
      .finally(() => setCarregandoSol(false));
  }, []);

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (user.tipo !== "CORRETOR" && user.tipo !== "IMOBILIARIA") {
    return (
      <div className="app-shell">
        <div className={styles.bloqueado}>
          <span>🔒</span>
          <p>Apenas corretores e imobiliárias podem criar anúncios.</p>
          <button className="btn btn--outline" onClick={() => router.back()}>Voltar</button>
        </div>
      </div>
    );
  }

  function handleArquivos(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? []);
    const novos = [...fotos, ...arquivos].slice(0, 15);
    setFotos(novos);
    setPreviews(novos.map((f) => URL.createObjectURL(f)));
  }

  function removerFoto(i: number) {
    const nf = fotos.filter((_, idx) => idx !== i);
    setFotos(nf);
    setPreviews(nf.map((f) => URL.createObjectURL(f)));
  }

  function selecionarSolicitacao(sol: SolicitacaoParaAnuncio) {
    setSolicitacaoId(sol.id);
    setSolicitacaoSel(sol);
    if (!valor) setValor(String(sol.valorMinimo));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!solicitacaoId) {
      setErro("Selecione um imóvel para anunciar");
      return;
    }

    const valorNum = parseFloat(valor);
    if (!valor || isNaN(valorNum) || valorNum <= 0) {
      setErro("Informe o valor do anúncio");
      return;
    }
    if (solicitacaoSel && valorNum < solicitacaoSel.valorMinimo) {
      setErro(`Valor deve ser no mínimo ${formatarValor(solicitacaoSel.valorMinimo)}`);
      return;
    }

    setErro("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("solicitacaoId", solicitacaoId);
      fd.append("valor", valor);
      fd.append("comissao", comissao);
      if (descricao.trim()) fd.append("descricao", descricao);
      if (usarMidiasDono && fotos.length === 0) fd.append("usarMidiasDono", "true");
      fotos.forEach((f) => fd.append("midias", f));

      const res = await anuncioService.criar(fd);
      router.push(`/anuncios/${res.data.id}`);
    } catch (err: any) {
      const msg =
        err.response?.data?.errors?.[0]?.msg ??
        err.response?.data?.error ??
        "Erro ao criar anúncio";
      setErro(msg);
    } finally {
      setLoading(false);
    }
  }

  const podeSubmeter =
    !!solicitacaoId &&
    !!valor &&
    parseFloat(valor) > 0 &&
    !!comissao;

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <span className={styles.headerTitle}>Criar anúncio</span>
        <span />
      </header>

      <main className="screen">
        <form onSubmit={handleSubmit}>

          {/* ─── Selecionar solicitação ─── */}
          <p className="section-title">Imóvel a anunciar</p>

          {carregandoSol ? (
            <div className={styles.loadingRow}>
              <div className={styles.spinner} />
            </div>
          ) : propostas.length === 0 ? (
            <div className={styles.semSolicitacoes}>
              <p>Nenhuma proposta aceita ainda.</p>
              <p>Envie propostas a donos de imóveis e aguarde a aprovação.</p>
            </div>
          ) : (
            <div className={styles.solicitacoesList}>
              {propostas.map((p) => {
                const sol = p.solicitacao;
                const foto = sol.midias?.[0];
                const selecionada = sol.id === solicitacaoId;
                return (
                  <div
                    key={sol.id}
                    className={`${styles.solCard} ${selecionada ? styles.solCardActive : ""}`}
                    onClick={() => selecionarSolicitacao(sol)}
                  >
                    {foto ? (
                      <img className={styles.solThumb} src={midiaUrl(foto.url)} alt={sol.titulo} />
                    ) : (
                      <div className={styles.solThumbEmpty}>🏠</div>
                    )}
                    <div className={styles.solInfo}>
                      <div className={styles.solTipo}>
                        {TIPO_LABEL[sol.tipo]} · {sol.finalidade === "VENDA" ? "Venda" : "Aluguel"}
                      </div>
                      <p className={styles.solTitulo}>{sol.titulo}</p>
                      <p className={styles.solLocal}>📍 {sol.cidade}, {sol.estado}</p>
                      <p className={styles.solValorMin}>
                        Mín: <strong>{formatarValor(sol.valorMinimo)}</strong>
                      </p>
                    </div>
                    <div className={`${styles.solRadio} ${selecionada ? styles.solRadioActive : ""}`}>
                      {selecionada && <div className={styles.solRadioDot} />}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Valor e comissão ─── */}
          {solicitacaoSel && (
            <>
              <p className="section-title" style={{ marginTop: 24 }}>Condições do anúncio</p>

              <div className={styles.valorRow}>
                <div className={styles.labeledInput}>
                  <label>Valor anunciado (R$)</label>
                  <div className={styles.valorInput}>
                    <span className={styles.valorPrefix}>R$</span>
                    <input
                      type="number"
                      placeholder={String(solicitacaoSel.valorMinimo)}
                      value={valor}
                      min={solicitacaoSel.valorMinimo}
                      onChange={(e) => setValor(e.target.value)}
                      style={{ paddingLeft: 44 }}
                    />
                  </div>
                  <span className={styles.valorHint}>
                    Mínimo: {formatarValor(solicitacaoSel.valorMinimo)}
                  </span>
                </div>
                <div className={styles.labeledInput}>
                  <label>Comissão (%)</label>
                  <input
                    type="number"
                    placeholder="3"
                    value={comissao}
                    min="0"
                    max="100"
                    step="0.5"
                    onChange={(e) => setComissao(e.target.value)}
                  />
                </div>
              </div>

              <p className="section-title" style={{ marginTop: 20 }}>Descrição adicional</p>
              <textarea
                className={styles.textarea}
                placeholder="Destaque os diferenciais do imóvel, condições especiais..."
                value={descricao}
                onChange={(e) => setDescricao(e.target.value)}
                rows={4}
              />

              <p className="section-title" style={{ marginTop: 20 }}>Fotos</p>

              {solicitacaoSel.midias?.length > 0 && (
                <div className={styles.opcoesMedias}>
                  <button
                    type="button"
                    className={`${styles.opcaoBtn} ${usarMidiasDono && fotos.length === 0 ? styles.opcaoBtnAtivo : ""}`}
                    onClick={() => { setUsarMidiasDono(true); setFotos([]); setPreviews([]); }}
                  >
                    <span>♻️</span>
                    Usar fotos do dono ({solicitacaoSel.midias.length})
                  </button>
                  <button
                    type="button"
                    className={`${styles.opcaoBtn} ${!usarMidiasDono || fotos.length > 0 ? styles.opcaoBtnAtivo : ""}`}
                    onClick={() => setUsarMidiasDono(false)}
                  >
                    <span>📷</span>
                    Minhas fotos
                  </button>
                </div>
              )}

              {(!usarMidiasDono || solicitacaoSel.midias?.length === 0) && (
                <>
                  <div
                    className={styles.uploadArea}
                    onClick={() => fileRef.current?.click()}
                  >
                    <span className={styles.uploadIcon}>📷</span>
                    <span className={styles.uploadLabel}>Toque para adicionar fotos</span>
                    <span className={styles.uploadHint}>Até 15 arquivos · JPG, PNG, MP4</span>
                  </div>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,video/mp4"
                    multiple
                    style={{ display: "none" }}
                    onChange={handleArquivos}
                  />
                  {previews.length > 0 && (
                    <div className={styles.previews}>
                      {previews.map((src, i) => (
                        <div key={i} className={styles.previewItem}>
                          <img src={src} alt={`foto ${i + 1}`} />
                          <button className={styles.removeBtn} type="button" onClick={() => removerFoto(i)}>×</button>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </>
          )}

          {/* Erro */}
          {erro && <div className={styles.erro}>{erro}</div>}

          {/* Submit */}
          <div className={styles.actions}>
            <button
              type="submit"
              className="btn btn--primary"
              disabled={loading || !podeSubmeter}
              style={{ opacity: podeSubmeter && !loading ? 1 : 0.4 }}
            >
              {loading ? "Publicando..." : "Publicar anúncio"}
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}

export default function NovoAnuncioPage() {
  return (
    <Suspense>
      <NovoAnuncioForm />
    </Suspense>
  );
}
