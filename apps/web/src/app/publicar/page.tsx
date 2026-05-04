"use client";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { solicitacaoService } from "../../services/api";
import styles from "./publicar.module.scss";

const TIPOS_IMOVEL = [
  { id: "CASA",        emoji: "🏡", label: "Casa" },
  { id: "APARTAMENTO", emoji: "🏢", label: "Apartamento" },
  { id: "COBERTURA",   emoji: "🏙️", label: "Cobertura" },
  { id: "TERRENO",     emoji: "🌿", label: "Terreno" },
  { id: "COMERCIAL",   emoji: "🏪", label: "Comercial" },
];

const FINALIDADES = [
  { id: "VENDA",   emoji: "🔑", label: "Venda" },
  { id: "ALUGUEL", emoji: "📋", label: "Aluguel" },
];

const TOTAL_STEPS = 3;

interface FormState {
  tipo: string;
  finalidade: string;
  titulo: string;
  descricao: string;
  endereco: string;
  cidade: string;
  estado: string;
  area: string;
  quartos: string;
  banheiros: string;
  vagas: string;
  valorMinimo: string;
}

const INITIAL: FormState = {
  tipo: "", finalidade: "",
  titulo: "", descricao: "",
  endereco: "", cidade: "", estado: "",
  area: "", quartos: "", banheiros: "", vagas: "",
  valorMinimo: "",
};

export default function PublicarPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>(INITIAL);
  const [fotos, setFotos] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  if (!user) {
    router.replace("/login");
    return null;
  }

  if (user.tipo !== "DONO") {
    return (
      <div className="app-shell">
        <div className={styles.bloqueado}>
          <span>🔒</span>
          <p>Apenas donos de imóveis podem publicar solicitações.</p>
          <button className="btn btn--outline" onClick={() => router.back()}>
            Voltar
          </button>
        </div>
      </div>
    );
  }

  function set(field: keyof FormState, value: string) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  function handleArquivos(e: React.ChangeEvent<HTMLInputElement>) {
    const arquivos = Array.from(e.target.files ?? []);
    const novos = [...fotos, ...arquivos].slice(0, 10);
    setFotos(novos);
    const urls = novos.map((f) => URL.createObjectURL(f));
    setPreviews(urls);
  }

  function removerFoto(index: number) {
    const novasFotos = fotos.filter((_, i) => i !== index);
    const novosPreviews = previews.filter((_, i) => i !== index);
    setFotos(novasFotos);
    setPreviews(novosPreviews);
  }

  function podeAvancar(): boolean {
    if (step === 0) return !!(form.tipo && form.finalidade);
    if (step === 1)
      return !!(
        form.titulo.trim() &&
        form.descricao.trim() &&
        form.endereco.trim() &&
        form.cidade.trim() &&
        form.estado.trim()
      );
    if (step === 2) return !!(form.area && form.valorMinimo);
    return false;
  }

  async function handleSubmit() {
    setErro("");
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append("tipo", form.tipo);
      fd.append("finalidade", form.finalidade);
      fd.append("titulo", form.titulo);
      fd.append("descricao", form.descricao);
      fd.append("endereco", form.endereco);
      fd.append("cidade", form.cidade);
      fd.append("estado", form.estado);
      fd.append("area", form.area);
      fd.append("valorMinimo", form.valorMinimo);
      if (form.quartos)   fd.append("quartos",   form.quartos);
      if (form.banheiros) fd.append("banheiros", form.banheiros);
      if (form.vagas)     fd.append("vagas",     form.vagas);
      fotos.forEach((f) => fd.append("midias", f));

      await solicitacaoService.criar(fd);
      router.push("/minhas-solicitacoes");
    } catch (err: any) {
      const msg = err.response?.data?.errors?.[0]?.msg
        ?? err.response?.data?.error
        ?? "Erro ao publicar solicitação";
      setErro(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="header">
        <button className={styles.backBtn} onClick={() => (step > 0 ? setStep(step - 1) : router.back())}>
          ←
        </button>
        <span className={styles.headerTitle}>Nova solicitação</span>
        <span className={styles.stepLabel}>{step + 1}/{TOTAL_STEPS}</span>
      </header>

      <main className="screen">
        {/* Barra de progresso */}
        <div className="progress-bar" style={{ marginBottom: 28 }}>
          {Array.from({ length: TOTAL_STEPS }).map((_, i) => (
            <div key={i} className={`step ${i <= step ? "active" : ""}`} />
          ))}
        </div>

        {/* ─── STEP 0: Tipo + Finalidade ─── */}
        {step === 0 && (
          <div>
            <h2 className={styles.stepTitle}>Que tipo de imóvel?</h2>
            <p className={styles.stepDesc}>Selecione o tipo e o objetivo.</p>

            <p className="section-title" style={{ marginTop: 20 }}>Tipo do imóvel</p>
            <div className={styles.tipoGrid}>
              {TIPOS_IMOVEL.map((t) => (
                <div
                  key={t.id}
                  className={`${styles.tipoCard} ${form.tipo === t.id ? styles.tipoCardActive : ""}`}
                  onClick={() => set("tipo", t.id)}
                >
                  <span className={styles.tipoEmoji}>{t.emoji}</span>
                  <span className={styles.tipoLabel}>{t.label}</span>
                  <div className={`${styles.radio} ${form.tipo === t.id ? styles.radioActive : ""}`}>
                    {form.tipo === t.id && <div className={styles.radioDot} />}
                  </div>
                </div>
              ))}
            </div>

            <p className="section-title" style={{ marginTop: 20 }}>Finalidade</p>
            <div className={styles.finalidadeRow}>
              {FINALIDADES.map((f) => (
                <div
                  key={f.id}
                  className={`${styles.finalidadeCard} ${form.finalidade === f.id ? styles.finalidadeActive : ""}`}
                  onClick={() => set("finalidade", f.id)}
                >
                  <span>{f.emoji}</span>
                  <span>{f.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ─── STEP 1: Detalhes + Localização ─── */}
        {step === 1 && (
          <div className={styles.formGroup}>
            <h2 className={styles.stepTitle}>Detalhes e localização</h2>

            <p className="section-title" style={{ marginTop: 20 }}>Sobre o imóvel</p>
            <input
              placeholder="Título (ex: Casa espaçosa no centro)"
              value={form.titulo}
              onChange={(e) => set("titulo", e.target.value)}
            />
            <textarea
              className={styles.textarea}
              placeholder="Descrição detalhada do imóvel..."
              value={form.descricao}
              onChange={(e) => set("descricao", e.target.value)}
              rows={4}
            />

            <p className="section-title" style={{ marginTop: 20 }}>Localização</p>
            <input
              placeholder="Endereço (rua, número, bairro)"
              value={form.endereco}
              onChange={(e) => set("endereco", e.target.value)}
            />
            <div className={styles.row}>
              <input
                placeholder="Cidade"
                value={form.cidade}
                onChange={(e) => set("cidade", e.target.value)}
              />
              <input
                placeholder="UF"
                value={form.estado}
                onChange={(e) => set("estado", e.target.value.toUpperCase())}
                maxLength={2}
                style={{ maxWidth: 72 }}
              />
            </div>
          </div>
        )}

        {/* ─── STEP 2: Características + Valor + Fotos ─── */}
        {step === 2 && (
          <div className={styles.formGroup}>
            <h2 className={styles.stepTitle}>Características e valor</h2>

            <p className="section-title" style={{ marginTop: 20 }}>Características</p>
            <div className={styles.row}>
              <div className={styles.labeledInput}>
                <label>Área (m²)</label>
                <input
                  type="number"
                  placeholder="Ex: 80"
                  value={form.area}
                  min="1"
                  onChange={(e) => set("area", e.target.value)}
                />
              </div>
              <div className={styles.labeledInput}>
                <label>Quartos</label>
                <input
                  type="number"
                  placeholder="—"
                  value={form.quartos}
                  min="0"
                  onChange={(e) => set("quartos", e.target.value)}
                />
              </div>
            </div>
            <div className={styles.row}>
              <div className={styles.labeledInput}>
                <label>Banheiros</label>
                <input
                  type="number"
                  placeholder="—"
                  value={form.banheiros}
                  min="0"
                  onChange={(e) => set("banheiros", e.target.value)}
                />
              </div>
              <div className={styles.labeledInput}>
                <label>Vagas</label>
                <input
                  type="number"
                  placeholder="—"
                  value={form.vagas}
                  min="0"
                  onChange={(e) => set("vagas", e.target.value)}
                />
              </div>
            </div>

            <p className="section-title" style={{ marginTop: 20 }}>Valor</p>
            <div className={styles.valorInput}>
              <span className={styles.valorPrefix}>R$</span>
              <input
                type="number"
                placeholder="Valor mínimo desejado"
                value={form.valorMinimo}
                min="1"
                onChange={(e) => set("valorMinimo", e.target.value)}
                style={{ paddingLeft: 44 }}
              />
            </div>
            <p className={styles.valorHint}>
              Corretores só poderão anunciar por um valor igual ou superior a este.
            </p>

            <p className="section-title" style={{ marginTop: 20 }}>Fotos e vídeos</p>
            <div className={styles.uploadArea} onClick={() => fileRef.current?.click()}>
              <span className={styles.uploadIcon}>📷</span>
              <span className={styles.uploadLabel}>Toque para adicionar fotos</span>
              <span className={styles.uploadHint}>Até 10 arquivos · JPG, PNG, MP4</span>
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
                    <button className={styles.removeBtn} onClick={() => removerFoto(i)}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Erro */}
        {erro && <div className={styles.erro}>{erro}</div>}

        {/* Botões */}
        <div className={styles.actions}>
          {step < TOTAL_STEPS - 1 ? (
            <button
              className="btn btn--primary"
              onClick={() => setStep(step + 1)}
              disabled={!podeAvancar()}
              style={{ opacity: podeAvancar() ? 1 : 0.4 }}
            >
              Próximo →
            </button>
          ) : (
            <button
              className="btn btn--primary"
              onClick={handleSubmit}
              disabled={loading || !podeAvancar()}
              style={{ opacity: podeAvancar() && !loading ? 1 : 0.4 }}
            >
              {loading ? "Publicando..." : "Publicar solicitação"}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
