# MeuImob 🏠

A rede social do mercado imobiliário.

---

## Pré-requisitos

- Node.js 18+
- Docker (para o banco de dados)
- npm 9+

---

## Setup inicial

### 1. Clone e instale as dependências

```bash
git clone https://github.com/seu-usuario/meuimob.git
cd meuimob
npm install
```

### 2. Suba o banco de dados

```bash
docker-compose up -d
```

### 3. Configure as variáveis de ambiente da API

```bash
cp apps/api/.env.example apps/api/.env
```

Edite `apps/api/.env` se necessário (por padrão já funciona com o Docker).

### 4. Rode as migrations do banco

```bash
npm run db:migrate
```

### 5. Inicie o projeto completo

```bash
npm run dev
```

- **Frontend:** http://localhost:3000
- **API:** http://localhost:3001
- **Prisma Studio:** `npm run db:studio`

---

## Estrutura do projeto

```
meuimob/
├── apps/
│   ├── web/          # Next.js (PWA)
│   └── api/          # Express + Prisma
├── docker-compose.yml
└── package.json
```

---

## Fases de desenvolvimento

- [x] **Fase 1** — Setup + Autenticação + Perfis
- [ ] **Fase 2** — Fluxo de solicitação do dono
- [ ] **Fase 3** — Feed de imóveis + filtro por região
- [ ] **Fase 4** — Aceite de corretores + painel do dono
- [ ] **Fase 5** — Chat interno
- [ ] **Fase 6** — Notificações push
- [ ] **Fase 7** — Analytics (views por corretor)

---

## Rotas da API

### Auth
| Método | Rota | Descrição |
|--------|------|-----------|
| POST | `/api/auth/register` | Cadastro |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Usuário logado |
