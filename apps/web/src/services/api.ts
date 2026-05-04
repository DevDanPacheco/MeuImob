import axios from "axios";
import Cookies from "js-cookie";

export const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api",
  headers: { "Content-Type": "application/json" },
});

api.interceptors.request.use((config) => {
  const token = Cookies.get("meuimob_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      Cookies.remove("meuimob_token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// ─── AUTH ─────────────────────────────────────────────────────────────────────
export const authService = {
  register: (data: RegisterDTO) => api.post("/auth/register", data),
  login:    (data: LoginDTO)    => api.post("/auth/login", data),
  me:       ()                  => api.get("/auth/me"),
};

// ─── SOLICITAÇÕES ─────────────────────────────────────────────────────────────
export const solicitacaoService = {
  criar: (data: FormData) =>
    api.post<Solicitacao>("/solicitacoes", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  listar: () => api.get<Solicitacao[]>("/solicitacoes"),
  buscar: (id: string) => api.get<SolicitacaoDetalhe>(`/solicitacoes/${id}`),
  cancelar: (id: string) => api.patch<Solicitacao>(`/solicitacoes/${id}/cancelar`),
};

// ─── PROPOSTAS ────────────────────────────────────────────────────────────────
export const propostaService = {
  enviar:  (data: PropostaDTO) => api.post<PropostaResumo>("/propostas", data),
  listar:  ()                  => api.get<PropostaComSolicitacao[]>("/propostas"),
  buscar:  (id: string)        => api.get<PropostaResumo>(`/propostas/${id}`),
  aceitar: (id: string)        => api.patch<PropostaResumo>(`/propostas/${id}/aceitar`),
  recusar: (id: string)        => api.patch<PropostaResumo>(`/propostas/${id}/recusar`),
};

// ─── ANALYTICS ────────────────────────────────────────────────────────────────
export const analyticsService = {
  corretor: () => api.get<AnalyticCorretor>("/analytics/corretor"),
  dono:     () => api.get<AnalyticDono>("/analytics/dono"),
};

// ─── PUSH ─────────────────────────────────────────────────────────────────────
export const pushService = {
  subscribe:   (data: { endpoint: string; p256dh: string; auth: string }) =>
    api.post("/push/subscribe", data),
  unsubscribe: (endpoint: string) =>
    api.delete("/push/unsubscribe", { data: { endpoint } }),
};

// ─── CHAT ─────────────────────────────────────────────────────────────────────
export const chatService = {
  iniciar:         (data: { anuncioId: string }) => api.post<{ chatId: string }>("/chats", data),
  listar:          ()                             => api.get<ChatResumo[]>("/chats"),
  buscar:          (id: string)                   => api.get<ChatDetalhe>(`/chats/${id}`),
  enviarMensagem:  (id: string, texto: string)    => api.post<MensagemChat>(`/chats/${id}/mensagens`, { texto }),
  marcarLida:      (id: string)                   => api.patch(`/chats/${id}/ler`),
  contagem:        ()                             => api.get<{ naoLidas: number }>("/chats/contagem"),
};

// ─── NOTIFICAÇÕES ─────────────────────────────────────────────────────────────
export const notificacaoService = {
  listar:         ()           => api.get<NotificacaoResponse>("/notificacoes"),
  contagem:       ()           => api.get<{ naoLidas: number }>("/notificacoes/contagem"),
  marcarLida:     (id: string) => api.patch(`/notificacoes/${id}/ler`),
  marcarTodas:    ()           => api.patch("/notificacoes/ler-todas"),
};

// ─── ANÚNCIOS ─────────────────────────────────────────────────────────────────
export const anuncioService = {
  criar: (data: FormData) =>
    api.post<AnuncioDetalhe>("/anuncios", data, {
      headers: { "Content-Type": "multipart/form-data" },
    }),
  listar: (params?: AnuncioFiltros) => api.get<AnuncioFeedResponse>("/anuncios", { params }),
  meus: () => api.get<AnuncioCard[]>("/anuncios/meus"),
  buscar: (id: string) => api.get<AnuncioDetalhe>(`/anuncios/${id}`),
  marcarInteresse: (id: string) => api.post(`/anuncios/${id}/interesse`),
  removerInteresse: (id: string) => api.delete(`/anuncios/${id}/interesse`),
};

// ─── TYPES ────────────────────────────────────────────────────────────────────

export interface RegisterDTO {
  nome: string;
  email: string;
  senha: string;
  tipo: "DONO" | "CORRETOR" | "IMOBILIARIA" | "COMPRADOR";
  telefone?: string;
  cidade?: string;
  estado?: string;
  creci?: string;
}

export interface LoginDTO {
  email: string;
  senha: string;
}

export interface User {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  avatar?: string;
  creci?: string;
  creciVerified: boolean;
}

export interface Midia {
  id: string;
  url: string;
  tipo: "image" | "video";
  ordem: number;
}

export interface Solicitacao {
  id: string;
  donoId: string;
  tipo: "CASA" | "APARTAMENTO" | "COBERTURA" | "TERRENO" | "COMERCIAL";
  finalidade: "VENDA" | "ALUGUEL";
  titulo: string;
  descricao: string;
  endereco: string;
  cidade: string;
  estado: string;
  area: number;
  quartos?: number;
  banheiros?: number;
  vagas?: number;
  valorMinimo: number;
  status: "ABERTA" | "EM_ANALISE" | "ATIVA" | "VENDIDA" | "CANCELADA";
  expiresAt?: string;
  createdAt: string;
  midias: Midia[];
  _count?: { propostas: number };
  dono?: { id: string; nome: string; avatar?: string; cidade?: string; estado?: string };
}

export interface PropostaResumo {
  id: string;
  valor: number;
  comissao: number;
  mensagem?: string;
  status: "PENDENTE" | "ACEITA" | "RECUSADA" | "CANCELADA";
  createdAt: string;
  corretor: {
    id: string;
    nome: string;
    avatar?: string;
    creci?: string;
    creciVerified: boolean;
    cidade?: string;
  };
  solicitacao?: { id: string; titulo: string; cidade: string; estado: string; valorMinimo: number; donoId?: string };
}

export interface PropostaComSolicitacao extends PropostaResumo {
  solicitacao: {
    id: string;
    titulo: string;
    tipo: string;
    finalidade: string;
    cidade: string;
    estado: string;
    valorMinimo: number;
    status: string;
    midias: Midia[];
  };
}

export interface PropostaDTO {
  solicitacaoId: string;
  valor: number;
  comissao: number;
  mensagem?: string;
}

export interface SolicitacaoDetalhe extends Solicitacao {
  dono: {
    id: string;
    nome: string;
    avatar?: string;
    telefone?: string;
    cidade?: string;
    estado?: string;
  };
  propostas: PropostaResumo[];
  _count: { propostas: number; anuncios: number };
}

// ─── ANÚNCIO TYPES ────────────────────────────────────────────────────────────

export interface AnuncioFiltros {
  cidade?: string;
  estado?: string;
  tipo?: string;
  finalidade?: string;
  valorMin?: number;
  valorMax?: number;
  quartosMin?: number;
  page?: number;
  limit?: number;
}

export interface AnuncioCard {
  id: string;
  valor: number;
  comissao: number;
  status: "ATIVO" | "PAUSADO" | "VENDIDO" | "CANCELADO";
  views: number;
  createdAt: string;
  corretor: {
    id: string;
    nome: string;
    avatar?: string;
    creci?: string;
    creciVerified: boolean;
    cidade?: string;
    estado?: string;
  };
  solicitacao: {
    id: string;
    titulo: string;
    tipo: string;
    finalidade: string;
    endereco: string;
    cidade: string;
    estado: string;
    area: number;
    quartos?: number;
    banheiros?: number;
    vagas?: number;
  };
  midias: Midia[];
  _count: { interesses: number };
}

export interface AnuncioDetalhe extends AnuncioCard {
  descricao?: string;
  temInteresse: boolean;
  corretor: AnuncioCard["corretor"] & { bio?: string };
  solicitacao: AnuncioCard["solicitacao"] & { descricao?: string; valorMinimo: number };
}

export interface AnuncioFeedResponse {
  data: AnuncioCard[];
  meta: { total: number; page: number; pages: number; limit: number };
}

// ─── NOTIFICAÇÃO TYPE ─────────────────────────────────────────────────────────

export interface Notificacao {
  id: string;
  userId: string;
  titulo: string;
  corpo: string;
  lida: boolean;
  link?: string;
  createdAt: string;
}

export interface NotificacaoResponse {
  notificacoes: Notificacao[];
  naoLidas: number;
}

// ─── ANALYTICS TYPES ──────────────────────────────────────────────────────────

export interface AnuncioAnalytic {
  id: string;
  valor: number;
  comissao: number;
  status: string;
  views: number;
  interesses: number;
  chats: number;
  taxaConversao: number;
  createdAt: string;
  solicitacao: { titulo: string; cidade: string; estado: string; tipo: string; finalidade: string };
  midias: Midia[];
}

export interface AnalyticCorretor {
  totais: { views: number; interesses: number; chats: number; anuncios: number; ativos: number };
  anuncios: AnuncioAnalytic[];
}

export interface SolicitacaoAnalytic {
  id: string;
  titulo: string;
  status: string;
  tipo: string;
  finalidade: string;
  cidade: string;
  estado: string;
  valorMinimo: number;
  createdAt: string;
  totalPropostas: number;
  midia: Midia | null;
  totalViews: number;
  totalInteresses: number;
  anuncios: {
    id: string;
    valor: number;
    status: string;
    views: number;
    interesses: number;
    percentualViews: number;
    corretor: { id: string; nome: string; avatar?: string; creci?: string; creciVerified: boolean; cidade?: string };
  }[];
}

export interface AnalyticDono {
  totais: { views: number; interesses: number; corretores: number; solicitacoes: number; ativas: number };
  solicitacoes: SolicitacaoAnalytic[];
}

// ─── CHAT TYPES ───────────────────────────────────────────────────────────────

export interface MensagemChat {
  id: string;
  chatId: string;
  remetenteId: string;
  texto: string;
  lida: boolean;
  createdAt: string;
  remetente: { id: string; nome: string; avatar?: string };
}

export interface ChatResumo {
  id: string;
  anuncioId?: string;
  createdAt: string;
  naoLidas: number;
  outroUsuario: { id: string; nome: string; avatar?: string; tipo: string } | null;
  ultimaMensagem?: MensagemChat;
  anuncio?: { id: string; titulo: string };
}

export interface ChatDetalhe {
  id: string;
  anuncioId?: string;
  mensagens: MensagemChat[];
  outroUsuario: { id: string; nome: string; avatar?: string; tipo: string } | null;
  anuncio?: { id: string; titulo: string; cidade: string; estado: string; valor: number };
}

// ─── HELPERS ──────────────────────────────────────────────────────────────────

const API_BASE =
  (process.env.NEXT_PUBLIC_API_URL || "http://localhost:3001/api").replace("/api", "");

export function midiaUrl(url: string): string {
  if (url.startsWith("http")) return url;
  return `${API_BASE}${url}`;
}

export function formatarValor(v: number): string {
  return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
}
