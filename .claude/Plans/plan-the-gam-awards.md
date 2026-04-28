# Plano de Desenvolvimento — The Game Awards App

## Contexto

Aplicação full stack para explorar o histórico do TGA e simular votações comunitárias. Usuários autenticados votam por categoria em cada edição; resultados ficam ocultos até revelação pelo admin. Dados históricos (2014–presente) em `data/the_game_awards.csv` são importados via seed. O PRD completo está em `PRD.md` e a referência técnica em `CLAUDE.md`.

---

## Fase 1 — Infraestrutura (base de tudo)

**Objetivo:** repositório funcional, banco inicializado, dados históricos disponíveis.

### 1.1 — Monorepo com npm workspaces
- Criar `package.json` raiz com `"workspaces": ["client", "server"]`
- Script raiz `dev` rodando client e server em paralelo via `concurrently`

### 1.2 — Estrutura de pastas

```
/tga-app
├── /client
├── /server
│   ├── /src
│   │   ├── /routes
│   │   ├── /controllers
│   │   ├── /middleware
│   │   ├── /db
│   │   │   └── /migrations
│   │   ├── /seed
│   │   └── /utils
│   ├── .env.example
│   └── package.json
└── /client
    ├── /src
    │   ├── /pages
    │   ├── /components
    │   ├── /context
    │   ├── /services
    │   ├── /hooks
    │   └── /utils
    └── package.json
```

### 1.3 — Migrations PostgreSQL (ordem obrigatória)
Arquivos em `server/src/db/migrations/`:
1. `001_create_users.sql` → tabela `users` (id, email, password_hash, role, created_at)
2. `002_create_editions.sql` → tabela `editions` (id, year UNIQUE, voting_closes_at, results_visible)
3. `003_create_categories.sql` → tabela `categories` (id, edition_id FK, name)
4. `004_create_nominees.sql` → tabela `nominees` (id, category_id FK, name, company, winner)
5. `005_create_votes.sql` → tabela `votes` (id, user_id FK, category_id FK, nominee_id FK, created_at, UNIQUE(user_id, category_id))

Runner: `server/src/db/migrate.js` — executa SQLs em ordem, idempotente.

### 1.4 — Seed script
- `server/src/seed/parseCSV.js` — lê `data/the_game_awards.csv`, retorna objetos normalizados
- `server/src/seed/seed.js` — para cada linha do CSV: upsert edition → category → nominee
- Coluna `voted` do CSV é ignorada (não persistida)
- Executar com `npm run seed --workspace=server`

### 1.5 — Variáveis de ambiente
Arquivo `server/.env` (não commitar):
```
DATABASE_URL=postgresql://user:password@localhost:5432/tga
JWT_SECRET=<string longa>
JWT_REFRESH_SECRET=<string longa diferente>
PORT=3000
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

---

## Fase 2 — Backend: Autenticação

**Arquivo central:** `server/src/utils/jwt.js` (gerar e validar access + refresh tokens)

### 2.1 — Utilitários
- `server/src/utils/jwt.js` — `signAccessToken(payload)`, `signRefreshToken(payload)`, `verifyToken(token, secret)`
- `server/src/utils/password.js` — `hashPassword(plain)`, `comparePassword(plain, hash)` (bcrypt, 10 rounds)
- `server/src/utils/errors.js` — classes `AuthError`, `ForbiddenError`, `NotFoundError`, `ValidationError`

### 2.2 — Middleware
- `server/src/middleware/requireAuth.js` — extrai Bearer token do header, verifica assinatura, injeta `req.user`
- `server/src/middleware/requireAdmin.js` — verifica `req.user.role === 'admin'`, lança ForbiddenError caso contrário
- `server/src/middleware/errorHandler.js` — captura erros lançados pelos controllers, retorna JSON padronizado

### 2.3 — Controller de autenticação
`server/src/controllers/authController.js`:
- `register` → valida email/senha, hash bcrypt, INSERT users, retorna user sem hash
- `login` → busca user por email, compara hash, gera access + refresh tokens, seta cookie httpOnly
- `refresh` → lê cookie refreshToken, verifica, gera novo access token
- `logout` → limpa cookie refreshToken

### 2.4 — Rotas de autenticação
`server/src/routes/authRoutes.js`:
```
POST /auth/register
POST /auth/login
POST /auth/refresh
POST /auth/logout
```

---

## Fase 3 — Backend: API Pública

Todas as rotas nesta fase requerem `requireAuth`.

### 3.1 — Controller de edições
`server/src/controllers/editionsController.js`:
- `listEditions` → SELECT editions, adiciona campo `status` derivado de `voting_closes_at` e `results_visible`
- `getCategories` → SELECT categories WHERE edition_id = :id
- `getCategoryNominees` → SELECT nominees WHERE category_id = :catId
- `getResults` → retorna 403 se `results_visible = false`; caso contrário, agrega votos + nominees.winner

### 3.2 — Controller de votos
`server/src/controllers/votesController.js`:
- `castVote` → verifica se `voting_closes_at < NOW()` (rejeita com 403); INSERT votes (PK unique lança erro tratado)
- `getUserVotes` → SELECT votes WHERE user_id = req.user.id

### 3.3 — Rotas públicas
`server/src/routes/editionsRoutes.js`:
```
GET  /editions
GET  /editions/:id/categories
GET  /editions/:id/categories/:catId
GET  /editions/:id/results
```
`server/src/routes/votesRoutes.js`:
```
POST /votes
GET  /votes/me
```

---

## Fase 4 — Backend: Admin

Todas as rotas requerem `requireAuth` + `requireAdmin`.

### 4.1 — Controller admin
`server/src/controllers/adminController.js`:
- CRUD completo para editions, categories, nominees
- `revealResults` → UPDATE editions SET results_visible = true
- `closeVoting` → UPDATE editions SET voting_closes_at = NOW()

### 4.2 — Rotas admin
`server/src/routes/adminRoutes.js`:
```
POST   /admin/editions
PUT    /admin/editions/:id
DELETE /admin/editions/:id
POST   /admin/editions/:id/categories
DELETE /admin/categories/:id
POST   /admin/categories/:id/nominees
DELETE /admin/nominees/:id
```

---

## Fase 5 — Frontend: Setup e Autenticação

### 5.1 — Inicialização
- Criar projeto com `npm create vite@latest client -- --template react`
- Instalar: `react-router-dom`, `axios`, `date-fns`

### 5.2 — Serviço de API
`client/src/services/api.js`:
- Instância Axios com `baseURL = http://localhost:3000`
- Interceptor de request: injeta `Authorization: Bearer <accessToken>`
- Interceptor de response: ao receber 401, chama `POST /auth/refresh`, atualiza token em memória, reenvia request original
- Access token armazenado apenas em memória (variável de módulo) — nunca em localStorage

### 5.3 — AuthContext
`client/src/context/AuthContext.jsx`:
- Estado: `user`, `isLoading`
- Ações: `login(email, password)`, `logout()`, `register(email, password)`
- Hook `useAuth()` para consumo

### 5.4 — Roteamento
`client/src/App.jsx`:
- `ProtectedRoute` redireciona para `/login` se não autenticado
- `AdminRoute` redireciona para `/` se não for admin
- Rotas:
  ```
  /login          → <Login />
  /register       → <Register />
  /               → <Home />           (protected)
  /editions/:id   → <Edition />        (protected)
  /editions/:id/categories/:catId → <Category /> (protected)
  /editions/:id/results → <Results />  (protected)
  /admin          → <Admin />          (admin only)
  ```

### 5.5 — Telas de autenticação
- `Login.jsx` — form email + senha, chama `authContext.login`, redireciona para `/`
- `Register.jsx` — form email + senha + confirmação, chama `authContext.register`

---

## Fase 6 — Frontend: Telas do Usuário

### 6.1 — Home (`/`)
- `useEditions` hook: GET /editions, retorna lista com `status` calculado
- Renderiza `EditionCard` por edição com badge de status
- Badge: `Votação aberta` (verde) | `Votação encerrada` (amarelo) | `Resultados disponíveis` (azul)

### 6.2 — Edition (`/editions/:id`)
- GET `/editions/:id/categories`
- Exibe lista de categorias com indicador de voto (`GET /votes/me` para checar)
- Progresso: "X de Y categorias votadas"

### 6.3 — Category (`/editions/:id/categories/:catId`)
- GET `/editions/:id/categories/:catId` para listar indicados
- `NomineeCard`: nome, empresa, botão "Votar"
- POST `/votes` ao votar; destaca o `nominee_id` votado localmente
- Bloqueia botões se `voting_closes_at < Date.now()` (verificado via dado da edição)

### 6.4 — Results (`/editions/:id/results`)
- GET `/editions/:id/results`
- Por categoria: barra de progresso ou % por indicado
- Badge "Vencedor Oficial" para `nominees.winner = true`
- Exibe mensagem amigável se 403 (resultados ainda não revelados)

---

## Fase 7 — Frontend: Painel Admin

### 7.1 — Admin (`/admin`)
- Layout com 3 tabs: Edições | Categorias | Indicados
- `AdminEditionsTab`:
  - Tabela de edições com ações: Editar, Revelar Resultados, Encerrar Votação, Deletar
  - Modal de criação/edição: campos `year` + `voting_closes_at` (datetime-local input)
- `AdminCategoriesTab`:
  - Seletor de edição → lista categorias
  - Modal de criação: campo `name`
- `AdminNomineesTab`:
  - Seletor de edição → seletor de categoria → lista indicados
  - Modal de criação: campos `name`, `company`, `winner` (toggle)

---

## Fase 8 — Testes e Validação

### Backend
- `supertest` + `jest` para integração
- Testar: registro, login, votação duplicada (deve retornar 409), voto após encerramento (403), acesso admin sem role (403), resultados ocultos (403)
- Executar: `npm test --workspace=server`

### Frontend (manual — sem servidor de dev automático neste estágio)
- Fluxo de cadastro → login → votar → tentar votar novamente
- Fluxo admin: criar edição → criar categoria → criar indicado → revelar resultado
- Verificar que rotas protegidas redirecionam sem token

---

## Arquivos Críticos por Fase

| Fase | Arquivos |
|------|----------|
| 1 | `package.json` (raiz), `server/src/db/migrate.js`, `server/src/db/migrations/*.sql`, `server/src/seed/seed.js` |
| 2 | `server/src/utils/jwt.js`, `server/src/middleware/requireAuth.js`, `server/src/controllers/authController.js` |
| 3 | `server/src/controllers/editionsController.js`, `server/src/controllers/votesController.js` |
| 4 | `server/src/controllers/adminController.js`, `server/src/routes/adminRoutes.js` |
| 5 | `client/src/services/api.js`, `client/src/context/AuthContext.jsx`, `client/src/App.jsx` |
| 6 | `client/src/pages/Home.jsx`, `Edition.jsx`, `Category.jsx`, `Results.jsx` |
| 7 | `client/src/pages/Admin.jsx`, componentes `AdminEditionsTab`, `AdminCategoriesTab`, `AdminNomineesTab` |
| 8 | `server/src/__tests__/`, testes manuais do frontend |
