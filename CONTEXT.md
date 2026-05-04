# MeuImob — Contexto do Projeto

> Leia este arquivo antes de qualquer implementação. Ele contém a história completa do produto, decisões técnicas e o roadmap de desenvolvimento.

---

## 🏠 O que é o MeuImob

MeuImob é **a rede social profissional do mercado imobiliário** — o "LinkedIn do setor de imóveis". Conecta **donos de imóveis**, **corretores**, **imobiliárias** e **compradores** em um único feed social, com um fluxo de negociação próprio e transparente.

A inspiração visual e de UX é o **LinkedIn**: feed central como porta de entrada, layout limpo, fundo claro, foco em conteúdo, sensação de seriedade profissional.

---

## 👥 Tipos de usuário

| Tipo          | Descrição                                            |
| ------------- | ---------------------------------------------------- |
| `DONO`        | Proprietário que quer vender ou alugar o imóvel      |
| `CORRETOR`    | Profissional autônomo do mercado imobiliário         |
| `IMOBILIARIA` | Empresa imobiliária (pode ter corretores vinculados) |
| `COMPRADOR`   | Pessoa buscando comprar ou alugar                    |

---

## 🚪 Acesso ao feed (importante!)

**O feed principal é PÚBLICO.** Qualquer pessoa que entrar no site/app consegue ver os imóveis sem precisar criar conta. Isso reduz fricção e permite que o app seja descoberto organicamente (compartilhamento de links, SEO, etc.).

A obrigatoriedade de login só aparece quando o usuário tenta:

- Marcar interesse em um imóvel
- Conversar com um corretor
- Criar uma solicitação (DONO)
- Aceitar uma solicitação (CORRETOR/IMOBILIARIA)
- Acessar o painel pessoal

Quando isso acontece, mostra um modal/tela de login com a mensagem certa: _"Crie uma conta grátis para continuar"_.

---

## 🔄 Fluxo principal do produto

```
1. DONO cria uma solicitação de venda/aluguel
   → título, descrição, fotos, vídeos, valor mínimo desejado

2. CORRETORES e IMOBILIÁRIAS veem a solicitação no feed
   → enviam proposta com: valor anunciado (≥ valor do dono), % de comissão e mensagem

3. DONO tem 48h para avaliar as propostas recebidas
   → pode aceitar ou recusar cada corretor individualmente
   → é notificado a cada novo aceite

4. Corretores aceitos publicam o imóvel
   → podem usar mídias do dono ou visitar para produzir novas
   → definem valor final e condições (nunca abaixo do mínimo do dono)

5. Imóvel vai ao ar no feed público
   → o mesmo imóvel pode aparecer por múltiplos corretores, cada um com seu valor
   → público pode curtir, comentar, compartilhar e clicar em "Tenho interesse"

6. Comprador aperta "Tenho interesse"
   → corretor é notificado e entra em contato via chat interno

7. Negócio fechado
   → dono E corretor precisam confirmar (dupla confirmação)
   → imóvel é marcado como vendido/alugado
   → comprador pode avaliar o corretor (nota 1-5 + comentário)
```

---

## ✅ Funcionalidades definidas (MVP)

### Autenticação e perfis

- Cadastro com tipo de usuário
- Login com JWT (7 dias)
- Perfil público com foto, bio, região de atuação
- Corretor pode se vincular a uma imobiliária
- Verificação de CRECI (manual no início, selo visual no perfil)

### Solicitação do dono

- Criar solicitação com fotos, vídeos, descrição e valor mínimo
- Janela de 48h para escolher corretores após publicar
- Dono pode aceitar ou recusar corretores individualmente
- Dono pode cancelar a solicitação a qualquer momento
- Notificação a cada corretor que aceitar

### Feed e descoberta

- **Feed público acessível sem login** (porta de entrada)
- Feed filtrado por região (filtro manual ou geolocalização)
- Filtros: tipo, finalidade, valor, quartos, verificados
- Curtidas, comentários e compartilhamentos nos posts
- Botão "Tenho interesse" no imóvel (pede login se necessário)

### Anúncio do corretor

- Corretor vincula o imóvel ao próprio perfil
- Define valor (≥ mínimo do dono) e condições
- Upload de mídias próprias ou uso das mídias do dono

### Analytics

- **Corretor:** views, interesses e contatos por imóvel
- **Dono:** views totais e por corretor, quantidade de interessados

### Chat interno

- Conversa entre comprador e corretor dentro do app
- Histórico preservado na plataforma

### Notificações

- Novo corretor aceitou sua solicitação (→ dono)
- Comprador marcou interesse no seu imóvel (→ corretor)
- Nova mensagem no chat (→ ambos)

### Sistema de reputação

- Avaliação pós-negócio: nota 1-5 + comentário
- Média de avaliações visível no perfil do corretor

---

## 🚫 Fora do MVP (futuro)

- Impulsionamento pago de imóveis
- Planos premium para imobiliárias
- Verificação automática de CRECI via API
- Posts gerais tipo LinkedIn (conteúdo do setor)

---

## 🛠️ Stack técnica

### Frontend — `apps/web`

| Tecnologia              | Uso                                  |
| ----------------------- | ------------------------------------ |
| Next.js 14 (App Router) | Framework principal, SSR, roteamento |
| TypeScript              | Tipagem em todo o frontend           |
| Sass + CSS Modules      | Estilização com variáveis e mixins   |
| Axios                   | Requisições HTTP com interceptor JWT |
| PWA (manifest.json)     | Instalável no Android via Chrome     |

### Backend — `apps/api`

| Tecnologia         | Uso                                  |
| ------------------ | ------------------------------------ |
| Node.js + Express  | Servidor HTTP                        |
| TypeScript         | Tipagem em todo o backend            |
| Prisma ORM         | Acesso ao banco, migrations, tipagem |
| PostgreSQL         | Banco de dados relacional            |
| JWT (jsonwebtoken) | Autenticação stateless               |
| bcryptjs           | Hash de senhas                       |
| multer             | Upload de fotos e vídeos             |
| express-validator  | Validação de inputs                  |

### Infra local

| Tecnologia              | Uso                                     |
| ----------------------- | --------------------------------------- |
| Docker + docker-compose | PostgreSQL local                        |
| npm workspaces          | Monorepo (web + api compartilham tipos) |

---

## 📁 Estrutura do projeto

```
meuimob/
├── apps/
│   ├── web/                        # Next.js PWA
│   │   └── src/
│   │       ├── app/                # Páginas (App Router)
│   │       │   ├── layout.tsx      # Root layout + AuthProvider
│   │       │   ├── page.tsx        # Feed público (porta de entrada)
│   │       │   ├── login/          # Tela de login
│   │       │   ├── register/       # Cadastro com seleção de tipo
│   │       │   ├── imovel/[id]/    # Detalhe do imóvel
│   │       │   ├── solicitar/      # Criar solicitação (DONO)
│   │       │   ├── painel/         # Painel pessoal do usuário
│   │       │   └── perfil/[id]/    # Perfil público
│   │       ├── components/         # Componentes reutilizáveis
│   │       ├── contexts/
│   │       │   └── AuthContext.tsx # useAuth() — user, login, register, logout
│   │       ├── services/
│   │       │   └── api.ts          # Axios instance + serviços
│   │       └── styles/
│   │           ├── _variables.scss # Cores, fontes, mixins
│   │           └── globals.scss    # Classes globais reutilizáveis
│   └── api/                        # Express API
│       ├── prisma/
│       │   └── schema.prisma       # Schema completo do banco
│       └── src/
│           ├── index.ts            # Entry point — registra todas as rotas
│           ├── lib/
│           │   ├── prisma.ts       # Singleton do PrismaClient
│           │   └── jwt.ts          # signToken() e verifyToken()
│           ├── middlewares/
│           │   └── auth.middleware.ts  # authenticate, requireTipo
│           └── routes/
│               ├── auth.routes.ts        # ✅ Implementado
│               ├── user.routes.ts        # 🔲 Stub
│               ├── solicitacao.routes.ts # 🔲 Stub
│               ├── anuncio.routes.ts     # 🔲 Stub
│               ├── proposta.routes.ts    # 🔲 Stub
│               ├── chat.routes.ts        # 🔲 Stub
│               └── notificacao.routes.ts # 🔲 Stub
├── docker-compose.yml
└── package.json
```

---

## 🎨 Design system — TEMA CLARO ESTILO LINKEDIN

### ⚠️ IMPORTANTE — LEIA ANTES DE ESTILIZAR

A interface deve ser **CLARA e PROFISSIONAL**, inspirada no LinkedIn.

**NÃO FAZER:**

- ❌ Tema escuro / fundos pretos ou azul-marinho
- ❌ Gradientes neon, glow effects, sombras coloridas
- ❌ Estética futurista, cyberpunk ou "tech bro"
- ❌ Cores vibrantes saturadas como cor principal
- ❌ Bordas arredondadas exageradas (16px+)
- ❌ Layouts genéricos de IA (cards flutuantes com glow azul)

**FAZER:**

- ✅ Fundo cinza muito claro com cards brancos
- ✅ Tipografia limpa, hierarquia clara
- ✅ Bordas sutis e sombras quase imperceptíveis
- ✅ Densidade de informação como no LinkedIn
- ✅ Sensação de **confiança, seriedade, familiaridade**
- ✅ Visual que um corretor de 50 anos use sem dificuldade

### Inspiração visual

- **LinkedIn** — layout principal, feed central, estrutura de cards (referência n°1)
- **Facebook (versão clássica)** — header com busca, navegação no topo
- **Zillow / Redfin** — visualização de imóveis nos cards

### Paleta de cores (Sass — `_variables.scss`)

```scss
// ─── Backgrounds ──────────────────────────────────────────────────────────
$bg: #f4f2ee; // fundo da página (cinza claro do LinkedIn)
$bg-card: #ffffff; // fundo de cards e superfícies
$bg-hover: #f3f2ef; // hover sutil

// ─── Texto ────────────────────────────────────────────────────────────────
$text-primary: rgba(0, 0, 0, 0.9); // preto suave
$text-secondary: rgba(0, 0, 0, 0.6); // texto secundário
$text-muted: rgba(0, 0, 0, 0.4); // texto auxiliar
$text-link: #0a66c2; // azul de link (LinkedIn)

// ─── Cor primária da marca ────────────────────────────────────────────────
$primary: #0a66c2; // azul LinkedIn (cor principal)
$primary-hover: #004182;
$primary-light: #e7f3ff; // azul claro para backgrounds
$primary-text: #ffffff;

// ─── Bordas ───────────────────────────────────────────────────────────────
$border: rgba(0, 0, 0, 0.08);
$border-strong: rgba(0, 0, 0, 0.2);

// ─── Estados ──────────────────────────────────────────────────────────────
$success: #057642;
$success-light: #ddf5e5;
$warning: #b24020;
$warning-light: #fce9d9;
$danger: #cc1016;
$danger-light: #fce6e6;

// ─── Tipografia ───────────────────────────────────────────────────────────
$font-sans:
  "Inter",
  "Segoe UI",
  system-ui,
  -apple-system,
  sans-serif;

// ─── Sombras ──────────────────────────────────────────────────────────────
$shadow-sm: 0 0 0 1px rgba(0, 0, 0, 0.08);
$shadow-md:
  0 1px 2px rgba(0, 0, 0, 0.08),
  0 0 0 1px rgba(0, 0, 0, 0.05);
$shadow-lg:
  0 4px 12px rgba(0, 0, 0, 0.08),
  0 0 0 1px rgba(0, 0, 0, 0.05);

// ─── Border radius ────────────────────────────────────────────────────────
$radius-sm: 4px;
$radius-md: 8px;
$radius-lg: 12px; // máximo — não passar disso
```

### Princípios de design

- **Cards brancos sobre fundo cinza claro** (`#FFFFFF` em `#F4F2EE`)
- **Bordas arredondadas suaves** (4-12px, nunca acima)
- **Sombras quase imperceptíveis** — só dão sensação de profundidade
- **Sem gradientes chamativos** — botões com cor sólida `$primary`
- **Tipografia Inter** — limpa e legível
- **Ícones sólidos e simples** — Lucide ou Heroicons
- **Espaçamento generoso** entre elementos
- **Densidade de informação alta** como no LinkedIn

### Layout estilo LinkedIn (desktop)

```
┌──────────────────────────────────────────────────┐
│  [MeuImob] [🔍 Busca]   [🏠 Início] [👥] [🔔]   │  ← Header fixo branco
├──────────────────────────────────────────────────┤
│  ┌────────┐  ┌──────────────────┐  ┌─────────┐  │
│  │        │  │                  │  │         │  │
│  │ Card   │  │   FEED CENTRAL   │  │ Sidebar │  │
│  │ Perfil │  │   imóveis +      │  │ promoçõ │  │
│  │        │  │   posts          │  │ corret. │  │
│  └────────┘  └──────────────────┘  └─────────┘  │
│   sticky        scroll                sticky     │
└──────────────────────────────────────────────────┘
                  fundo: #F4F2EE
```

### Layout mobile

- Header fixo branco com logo e ícones (busca, notificação, perfil)
- Feed central ocupando toda a largura, cards brancos
- Bottom nav com 5 itens: Início, Buscar, Postar, Notificações, Perfil
- Bottom nav SEMPRE branca com ícones cinza, ícone ativo em azul `$primary`

### Componentes essenciais (estilo LinkedIn)

**Card de imóvel no feed:**

- Background branco
- Header: avatar do corretor + nome + tipo (Corretor/Imobiliária) + selo CRECI ✓ + tempo do post
- Foto grande do imóvel
- Linha com preço destacado em **negrito grande**
- Linha com endereço, área, quartos
- Descrição curta
- Footer com 4 ações em linha: Curtir, Comentar, Compartilhar, **Tenho interesse** (este último em azul, destaque)

**Card de perfil (sidebar):**

- Banner colorido pequeno no topo
- Avatar circular sobreposto
- Nome em negrito + subtítulo (tipo de usuário)
- Botão "Ver perfil completo"

**Botão primário:**

- Background `$primary` (#0A66C2)
- Texto branco bold
- Border-radius `$radius-lg` (12px) — botões pill/oval como no LinkedIn
- Hover: `$primary-hover`

**Botão secundário (outline):**

- Background transparente
- Borda 1px sólida `$primary`
- Texto `$primary` bold
- Hover: background `$primary-light`

**Input:**

- Fundo branco
- Borda 1px `$border-strong`
- Border-radius `$radius-sm` (4px)
- Sem efeitos de glow no focus, apenas borda mais escura

---

## 🗄️ Modelos do banco (Prisma)

```
User            → todos os tipos de usuário
Vinculo         → corretor ↔ imobiliária
Solicitacao     → pedido de venda/aluguel do dono
Midia           → fotos e vídeos (vinculada a Solicitacao ou Anuncio)
Proposta        → oferta do corretor para o dono
Anuncio         → imóvel publicado pelo corretor (após aceite)
Interesse       → comprador marcou interesse em um Anuncio
Avaliacao       → nota e comentário pós-negócio
Chat            → conversa entre usuários
ChatParticipant → participantes de um chat
Mensagem        → mensagem dentro de um chat
Notificacao     → notificações do sistema
```

---

## 🗺️ Rotas da API implementadas

### Auth (`/api/auth`)

| Método | Rota        | Auth | Descrição      |
| ------ | ----------- | ---- | -------------- |
| POST   | `/register` | ❌   | Cadastro       |
| POST   | `/login`    | ❌   | Login          |
| GET    | `/me`       | ✅   | Usuário logado |

---

## 📋 Fases de desenvolvimento

| Fase | Status      | Descrição                                    |
| ---- | ----------- | -------------------------------------------- |
| 1    | ✅ Completo | Setup + autenticação + perfis                |
| 2    | 🔲          | Fluxo de solicitação do dono                 |
| 3    | 🔲          | Feed público de imóveis + filtro por região  |
| 4    | 🔲          | Aceite de corretores + painel do dono        |
| 5    | 🔲          | Chat interno                                 |
| 6    | 🔲          | Notificações push                            |
| 7    | 🔲          | Analytics — views por corretor e para o dono |

> Nota: a página inicial (`/`) é o feed público — porta de entrada do app, sem necessidade de login.

---

## 📌 Convenções do projeto

- Sempre use TypeScript — sem `any` quando possível
- CSS com Sass + CSS Modules — nunca estilos inline
- Toda rota autenticada usa o middleware `authenticate`
- Restrições por tipo de usuário usam `requireTipo(...tipos)`
- Senhas sempre com `bcryptjs` (salt 12)
- Nunca retornar o campo `senha` nas respostas da API
- Nomes de variáveis e comentários em português
- Commits em português descrevendo o que foi feito
- **Feed público é a porta de entrada** — não exigir login para visualizar
- **Tema CLARO estilo LinkedIn** — nunca tema escuro ou estética futurista

---

## ⚙️ Como rodar o projeto

```bash
# Banco de dados
docker-compose up -d

# Instalar dependências
npm install

# Variáveis de ambiente (só na primeira vez)
cp apps/api/.env.example apps/api/.env

# Migrations
npm run db:migrate

# Rodar tudo
npm run dev
# → Frontend: http://localhost:3000
# → API:      http://localhost:3001

# Visualizar banco
npm run db:studio
```
