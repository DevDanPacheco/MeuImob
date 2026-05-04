"use client";
import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import { useAuth } from "../../../contexts/AuthContext";
import { anuncioService, chatService, midiaUrl, formatarValor, AnuncioDetalhe } from "../../../services/api";
import styles from "./anuncio.module.scss";

const TIPO_LABEL: Record<string, string> = {
  CASA: "Casa", APARTAMENTO: "Apartamento", COBERTURA: "Cobertura",
  TERRENO: "Terreno", COMERCIAL: "Comercial",
};

export default function AnuncioDetalhePage() {
  const { user } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [anuncio, setAnuncio] = useState<AnuncioDetalhe | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [fotoAtiva, setFotoAtiva] = useState(0);
  const [interesseLoading, setInteresseLoading] = useState(false);
  const [temInteresse, setTemInteresse] = useState(false);
  const [totalInteresses, setTotalInteresses] = useState(0);
  const [chatLoading, setChatLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    anuncioService
      .buscar(id)
      .then((res) => {
        setAnuncio(res.data);
        setTemInteresse(res.data.temInteresse);
        setTotalInteresses(res.data._count.interesses);
      })
      .catch(() => router.replace("/buscar"))
      .finally(() => setCarregando(false));
  }, [id]);

  if (!user) {
    router.replace("/login");
    return null;
  }

  async function handleFalar() {
    if (!anuncio) return;
    setChatLoading(true);
    try {
      const res = await chatService.iniciar({ anuncioId: anuncio.id });
      router.push(`/chat/${res.data.chatId}`);
    } catch {
      setChatLoading(false);
    }
  }

  async function toggleInteresse() {
    if (!anuncio) return;
    setInteresseLoading(true);
    try {
      if (temInteresse) {
        await anuncioService.removerInteresse(anuncio.id);
        setTemInteresse(false);
        setTotalInteresses((n) => Math.max(0, n - 1));
      } else {
        await anuncioService.marcarInteresse(anuncio.id);
        setTemInteresse(true);
        setTotalInteresses((n) => n + 1);
      }
    } catch (err: any) {
      if (err.response?.status === 409) {
        setTemInteresse(true);
      }
    } finally {
      setInteresseLoading(false);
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

  if (!anuncio) return null;

  const { solicitacao, corretor } = anuncio;
  const fotos = anuncio.midias.filter((m) => m.tipo === "image");
  const isCorretor = user.tipo === "CORRETOR" || user.tipo === "IMOBILIARIA";
  const isProprioCorretor = anuncio.corretor.id === user.id;

  return (
    <div className="app-shell">
      {/* Header flutuante sobre a foto */}
      <div className={styles.floatingHeader}>
        <button className={styles.backBtn} onClick={() => router.back()}>←</button>
        <div className={styles.headerActions}>
          <button className={styles.shareBtn} title="Compartilhar">⬆️</button>
        </div>
      </div>

      {/* Galeria de fotos */}
      <div className={styles.galeria}>
        {fotos.length > 0 ? (
          <>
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
          </>
        ) : (
          <div className={styles.semFoto}>🏠</div>
        )}
        <div className={styles.galeriaOverlay} />
      </div>

      <main className={styles.content}>
        {/* Tag finalidade + tipo */}
        <div className={styles.tagRow}>
          <span className="tag tag--blue">
            {solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
          </span>
          <span className="tag tag--muted">{TIPO_LABEL[solicitacao.tipo]}</span>
        </div>

        {/* Título e valor */}
        <div className={styles.cabecalho}>
          <div>
            <h1 className={styles.titulo}>{solicitacao.titulo}</h1>
            <p className={styles.local}>📍 {solicitacao.endereco}, {solicitacao.cidade} — {solicitacao.estado}</p>
          </div>
          <div className={styles.valorBlock}>
            <p className={styles.valor}>{formatarValor(anuncio.valor)}</p>
            <p className={styles.valorHint}>
              {solicitacao.finalidade === "ALUGUEL" ? "/mês" : ""}
            </p>
          </div>
        </div>

        {/* Características */}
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

        {/* Descrição */}
        {(anuncio.descricao || solicitacao.descricao) && (
          <div className={styles.secao}>
            <p className="section-title">Sobre o imóvel</p>
            <p className={styles.descricao}>
              {anuncio.descricao || solicitacao.descricao}
            </p>
          </div>
        )}

        {/* Corretor */}
        <div className={styles.secao}>
          <p className="section-title">Corretor responsável</p>
          <div className={styles.corretorCard}>
            <div className="avatar avatar--lg">
              {corretor.nome.charAt(0).toUpperCase()}
            </div>
            <div className={styles.corretorInfo}>
              <div className={styles.corretorNome}>
                {corretor.nome}
                {corretor.creciVerified && (
                  <span className={styles.creciVerified} title="CRECI Verificado">
                    ✓ CRECI
                  </span>
                )}
              </div>
              {corretor.creci && (
                <p className={styles.corretorCreci}>CRECI {corretor.creci}</p>
              )}
              {corretor.cidade && (
                <p className={styles.corretorCidade}>
                  📍 {corretor.cidade}, {corretor.estado}
                </p>
              )}
              {corretor.bio && (
                <p className={styles.corretorBio}>{corretor.bio}</p>
              )}
            </div>
          </div>
        </div>

        {/* Stats */}
        <div className={styles.statsRow}>
          <div className={styles.stat}>
            <span className={styles.statVal}>{anuncio.views}</span>
            <span className={styles.statLabel}>Visualizações</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{totalInteresses}</span>
            <span className={styles.statLabel}>Interessados</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{anuncio.comissao}%</span>
            <span className={styles.statLabel}>Comissão</span>
          </div>
        </div>

        {/* Espaço para o botão fixo */}
        <div style={{ height: 100 }} />
      </main>

      {/* Botão de ação fixo */}
      <div className={styles.stickyAction}>
        {isProprioCorretor ? (
          <div className={styles.corretorActions}>
            <p className={styles.ownLabel}>Seu anúncio · {totalInteresses} interesse{totalInteresses !== 1 ? "s" : ""}</p>
          </div>
        ) : isCorretor ? (
          <p className={styles.corretorMsg}>
            Apenas compradores podem registrar interesse.
          </p>
        ) : (
          <div className={styles.compradorActions}>
            <button
              className={`${styles.interesseBtn} ${temInteresse ? styles.interesseAtivo : ""}`}
              onClick={toggleInteresse}
              disabled={interesseLoading}
            >
              {interesseLoading
                ? "..."
                : temInteresse
                ? "✓ Interesse"
                : "♥ Interesse"}
            </button>
            <button
              className={styles.falarBtn}
              onClick={handleFalar}
              disabled={chatLoading}
            >
              {chatLoading ? "..." : "💬 Falar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
