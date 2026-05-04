"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "../../contexts/AuthContext";
import styles from "./auth.module.scss";

const TIPOS = [
  { id: "DONO",        emoji: "🏡", label: "Dono do imóvel",      desc: "Quero vender ou alugar" },
  { id: "CORRETOR",    emoji: "🪪", label: "Corretor",             desc: "Sou profissional do setor" },
  { id: "IMOBILIARIA", emoji: "🏢", label: "Imobiliária",          desc: "Represento uma empresa" },
  { id: "COMPRADOR",   emoji: "🔍", label: "Comprador / Inquilino", desc: "Estou buscando um imóvel" },
];

export default function RegisterPage() {
  const { register } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    tipo: "", nome: "", email: "", senha: "",
    telefone: "", cidade: "", estado: "", creci: "",
  });
  const [erro, setErro] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setLoading(true);
    try {
      await register(form);
      router.push("/feed");
    } catch (err: any) {
      setErro(err.response?.data?.error || "Erro ao criar conta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.logo}>MeuImob</div>

      {step === 0 && (
        <>
          <h1 className={styles.title}>Quem é você?</h1>
          <p className={styles.subtitle}>Personalizamos sua experiência.</p>
          <div className={styles.tipoGrid}>
            {TIPOS.map((t) => (
              <div
                key={t.id}
                className={`${styles.tipoCard} ${form.tipo === t.id ? styles.tipoCardActive : ""}`}
                onClick={() => setForm({ ...form, tipo: t.id })}
              >
                <span className={styles.tipoEmoji}>{t.emoji}</span>
                <div>
                  <div className={styles.tipoLabel}>{t.label}</div>
                  <div className={styles.tipoDesc}>{t.desc}</div>
                </div>
                <div className={`${styles.radio} ${form.tipo === t.id ? styles.radioActive : ""}`}>
                  {form.tipo === t.id && <div className={styles.radioDot} />}
                </div>
              </div>
            ))}
          </div>
          <button
            className="btn btn--primary"
            onClick={() => setStep(1)}
            disabled={!form.tipo}
            style={{ opacity: form.tipo ? 1 : 0.4 }}
          >
            Próximo →
          </button>
        </>
      )}

      {step === 1 && (
        <form onSubmit={handleSubmit} className={styles.form}>
          <h1 className={styles.title}>Seus dados</h1>
          <input placeholder="Nome completo" value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} required />
          <input type="email" placeholder="E-mail" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input type="password" placeholder="Senha (mínimo 6 caracteres)" value={form.senha} onChange={(e) => setForm({ ...form, senha: e.target.value })} required />
          <input placeholder="Telefone (opcional)" value={form.telefone} onChange={(e) => setForm({ ...form, telefone: e.target.value })} />
          <div className={styles.row}>
            <input placeholder="Cidade" value={form.cidade} onChange={(e) => setForm({ ...form, cidade: e.target.value })} />
            <input placeholder="Estado" value={form.estado} onChange={(e) => setForm({ ...form, estado: e.target.value })} style={{ maxWidth: 80 }} />
          </div>
          {(form.tipo === "CORRETOR" || form.tipo === "IMOBILIARIA") && (
            <input placeholder="CRECI (opcional por enquanto)" value={form.creci} onChange={(e) => setForm({ ...form, creci: e.target.value })} />
          )}
          {erro && <div className={styles.erro}>{erro}</div>}
          <button type="submit" className="btn btn--primary" disabled={loading}>
            {loading ? "Criando conta..." : "Criar conta"}
          </button>
          <button type="button" className="btn btn--outline" onClick={() => setStep(0)} style={{ marginTop: 8 }}>
            ← Voltar
          </button>
        </form>
      )}

      <p className={styles.link}>
        Já tem conta? <Link href="/login">Entrar</Link>
      </p>
    </div>
  );
}
