"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../contexts/AuthContext";
import { anuncioService, midiaUrl, formatarValor, AnuncioCard, AnuncioFiltros } from "../../services/api";
import styles from "./buscar.module.scss";

const NAV = [
  { icon: "🏠", label: "Feed",    href: "/feed" },
  { icon: "🔍", label: "Buscar",  href: "/buscar" },
  { icon: "➕", label: "Publicar", href: "/publicar" },
  { icon: "💬", label: "Chat",    href: "/chat" },
  { icon: "👤", label: "Perfil",  href: "/perfil" },
];

const TIPOS = [
  { id: "", label: "Todos" },
  { id: "CASA", label: "Casa" },
  { id: "APARTAMENTO", label: "Apto" },
  { id: "COBERTURA", label: "Cobertura" },
  { id: "TERRENO", label: "Terreno" },
  { id: "COMERCIAL", label: "Comercial" },
];

const FINALIDADES = [
  { id: "", label: "Todos" },
  { id: "VENDA", label: "Venda" },
  { id: "ALUGUEL", label: "Aluguel" },
];

const TIPO_EMOJI: Record<string, string> = {
  CASA: "🏡", APARTAMENTO: "🏢", COBERTURA: "🏙️", TERRENO: "🌿", COMERCIAL: "🏪",
};

export default function BuscarPage() {
  const { user } = useAuth();
  const router = useRouter();

  const [anuncios, setAnuncios] = useState<AnuncioCard[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);

  const [filtros, setFiltros] = useState<AnuncioFiltros>({
    cidade: "", estado: "", tipo: "", finalidade: "",
    valorMin: undefined, valorMax: undefined, quartosMin: undefined,
  });
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [busca, setBusca] = useState("");

  function setFiltro<K extends keyof AnuncioFiltros>(key: K, value: AnuncioFiltros[K]) {
    setFiltros((f) => ({ ...f, [key]: value }));
    setPage(1);
  }

  const carregar = useCallback(
    async (p: number) => {
      setCarregando(true);
      try {
        const params: AnuncioFiltros = { ...filtros, page: p, limit: 20 };
        if (busca.trim()) params.cidade = busca.trim();
        // Remove filtros vazios
        Object.keys(params).forEach((k) => {
          if (params[k as keyof AnuncioFiltros] === "" || params[k as keyof AnuncioFiltros] === undefined)
            delete params[k as keyof AnuncioFiltros];
        });
        const res = await anuncioService.listar(params);
        setAnuncios(p === 1 ? res.data.data : (prev) => [...prev, ...res.data.data]);
        setTotal(res.data.meta.total);
        setPages(res.data.meta.pages);
        setPage(p);
      } catch (err) {
        console.error(err);
      } finally {
        setCarregando(false);
      }
    },
    [filtros, busca]
  );

  useEffect(() => {
    carregar(1);
  }, [filtros]);

  function handleBusca(e: React.FormEvent) {
    e.preventDefault();
    carregar(1);
  }

  if (!user) {
    router.replace("/login");
    return null;
  }

  return (
    <div className="app-shell">
      <header className="header">
        <span className="logo">MeuImob</span>
        <button
          className={styles.filtroToggle}
          onClick={() => setMostrarFiltros((v) => !v)}
          title="Filtros"
        >
          {mostrarFiltros ? "✕" : "⚙️"}
        </button>
      </header>

      <main className="screen" style={{ paddingTop: 0 }}>
        {/* Barra de busca */}
        <form className={styles.buscaBar} onSubmit={handleBusca}>
          <input
            className={styles.buscaInput}
            placeholder="Buscar por cidade ou bairro..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
          />
          <button type="submit" className={styles.buscaBtn}>🔍</button>
        </form>

        {/* Filtros de tipo — pill chips */}
        <div className={styles.chips}>
          {TIPOS.map((t) => (
            <button
              key={t.id}
              className={`${styles.chip} ${filtros.tipo === t.id ? styles.chipActive : ""}`}
              onClick={() => setFiltro("tipo", t.id as any)}
            >
              {t.id && <span>{TIPO_EMOJI[t.id]}</span>}
              {t.label}
            </button>
          ))}
        </div>

        {/* Filtros avançados */}
        {mostrarFiltros && (
          <div className={styles.filtrosBox}>
            <p className="section-title">Filtros</p>

            <div className={styles.filtroRow}>
              <div className={styles.filtroItem}>
                <label>Finalidade</label>
                <select
                  value={filtros.finalidade}
                  onChange={(e) => setFiltro("finalidade", e.target.value as any)}
                >
                  {FINALIDADES.map((f) => (
                    <option key={f.id} value={f.id}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div className={styles.filtroItem}>
                <label>Quartos mín.</label>
                <select
                  value={filtros.quartosMin ?? ""}
                  onChange={(e) => setFiltro("quartosMin", e.target.value ? parseInt(e.target.value) : undefined)}
                >
                  <option value="">Todos</option>
                  {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+</option>)}
                </select>
              </div>
            </div>

            <div className={styles.filtroRow}>
              <div className={styles.filtroItem}>
                <label>Valor mín. (R$)</label>
                <input
                  type="number"
                  placeholder="Ex: 200000"
                  value={filtros.valorMin ?? ""}
                  min="0"
                  onChange={(e) => setFiltro("valorMin", e.target.value ? parseFloat(e.target.value) : undefined)}
                />
              </div>
              <div className={styles.filtroItem}>
                <label>Valor máx. (R$)</label>
                <input
                  type="number"
                  placeholder="Ex: 800000"
                  value={filtros.valorMax ?? ""}
                  min="0"
                  onChange={(e) => setFiltro("valorMax", e.target.value ? parseFloat(e.target.value) : undefined)}
                />
              </div>
            </div>

            <div className={styles.filtroRow}>
              <div className={styles.filtroItem}>
                <label>Estado (UF)</label>
                <input
                  placeholder="Ex: SP"
                  value={filtros.estado ?? ""}
                  maxLength={2}
                  onChange={(e) => setFiltro("estado", e.target.value.toUpperCase())}
                />
              </div>
              <div className={styles.filtroItem}>
                <label>&nbsp;</label>
                <button
                  className={styles.limparFiltros}
                  onClick={() => {
                    setFiltros({ cidade: "", estado: "", tipo: "", finalidade: "" });
                    setBusca("");
                    setPage(1);
                  }}
                >
                  Limpar filtros
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Contador de resultados */}
        <div className={styles.resultHeader}>
          <span className={styles.resultCount}>
            {carregando ? "Buscando..." : `${total} imóve${total !== 1 ? "is" : "l"} encontrado${total !== 1 ? "s" : ""}`}
          </span>
        </div>

        {/* Loading skeleton */}
        {carregando && anuncios.length === 0 && (
          <div className={styles.skeletons}>
            {[1, 2, 3].map((i) => (
              <div key={i} className={styles.skeleton} />
            ))}
          </div>
        )}

        {/* Resultados */}
        {!carregando && anuncios.length === 0 && (
          <div className={styles.emptyState}>
            <span>🏘️</span>
            <p>Nenhum imóvel encontrado com esses filtros.</p>
            <button
              className="btn btn--outline btn--small"
              onClick={() => {
                setFiltros({ cidade: "", estado: "", tipo: "", finalidade: "" });
                setBusca("");
              }}
            >
              Limpar filtros
            </button>
          </div>
        )}

        <div className={styles.grid}>
          {anuncios.map((a) => (
            <AnuncioCardUI
              key={a.id}
              anuncio={a}
              onClick={() => router.push(`/anuncios/${a.id}`)}
            />
          ))}
        </div>

        {/* Carregar mais */}
        {page < pages && !carregando && (
          <button
            className="btn btn--outline"
            style={{ marginTop: 8 }}
            onClick={() => carregar(page + 1)}
          >
            Carregar mais
          </button>
        )}
        {carregando && anuncios.length > 0 && (
          <div className={styles.loadingMore}>
            <div className={styles.spinner} />
          </div>
        )}
      </main>

      <nav className="bottom-nav">
        {NAV.map((item) => (
          <div
            key={item.href}
            className={`nav-item ${item.href === "/buscar" ? "active" : ""}`}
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

function AnuncioCardUI({ anuncio, onClick }: { anuncio: AnuncioCard; onClick: () => void }) {
  const { solicitacao, corretor, midias, valor, _count } = anuncio;
  const foto = midias?.[0];

  return (
    <div className={styles.card} onClick={onClick}>
      <div className={styles.cardImg}>
        {foto ? (
          <img src={midiaUrl(foto.url)} alt={solicitacao.titulo} />
        ) : (
          <div className={styles.cardImgPlaceholder}>
            {TIPO_EMOJI[solicitacao.tipo] ?? "🏠"}
          </div>
        )}
        <span className={`tag tag--blue ${styles.cardFinalidade}`}>
          {solicitacao.finalidade === "VENDA" ? "Venda" : "Aluguel"}
        </span>
      </div>

      <div className={styles.cardBody}>
        <p className={styles.cardValor}>{formatarValor(valor)}</p>
        <p className={styles.cardTitulo}>{solicitacao.titulo}</p>
        <p className={styles.cardLocal}>📍 {solicitacao.cidade}, {solicitacao.estado}</p>

        <div className={styles.cardCarac}>
          {solicitacao.area && <span>📐 {solicitacao.area} m²</span>}
          {solicitacao.quartos != null && <span>🛏 {solicitacao.quartos}</span>}
          {solicitacao.banheiros != null && <span>🚿 {solicitacao.banheiros}</span>}
          {solicitacao.vagas != null && <span>🚗 {solicitacao.vagas}</span>}
        </div>

        <div className={styles.cardFooter}>
          <div className={styles.cardCorretor}>
            <div className="avatar avatar--sm">{corretor.nome.charAt(0)}</div>
            <span className={styles.corretorNome}>
              {corretor.nome.split(" ")[0]}
              {corretor.creciVerified && <span className={styles.verificado}>✓</span>}
            </span>
          </div>
          <span className={styles.cardInteresses}>
            ♥ {_count.interesses}
          </span>
        </div>
      </div>
    </div>
  );
}
