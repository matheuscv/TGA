# PRD — The Game Awards App

**Data:** 2026-04-28
**Stack:** React (Vite) + Node.js/Express + PostgreSQL + JWT

---

## 1. Visão Geral

Aplicação full stack para explorar o histórico do The Game Awards (TGA) e simular votações por edição. Usuários autenticados votam em seus favoritos por categoria; resultados ficam ocultos até que um administrador os revele — replicando a dinâmica do evento real. O dataset histórico (2014–presente) é importado via seed e novas edições podem ser adicionadas pelo admin.

---

## 2. Objetivos

- Permitir que usuários explorem indicados e vencedores históricos do TGA
- Oferecer votação por categoria com revelação controlada de resultados
- Suportar adição de novas edições do TGA sem alterações de código
- Separar permissões entre usuário comum e administrador

---

## 3. Usuários e Perfis

| Perfil | Acesso |
|---|---|
| Não autenticado | Apenas telas de login e cadastro |
| Usuário | Explorar edições, categorias, indicados e votar |
| Admin | Tudo do usuário + painel de gerenciamento do TGA |

---

## 4. Funcionalidades

### 4.1 Autenticação

- Cadastro com e-mail e senha
- Login retorna **access token** (15 min) + **refresh token** (7 dias, httpOnly cookie)
- Renovação silenciosa do access token via `/auth/refresh`
- Logout invalida o refresh token

### 4.2 Usuário Autenticado

**Home**
- Lista de todas as edições do TGA (2014–presente) com status:
  - `Votação aberta` — dentro do prazo
  - `Votação encerrada` — prazo expirado, resultados ainda não revelados
  - `Resultados disponíveis` — admin revelou os resultados

**Página de Edição**
- Lista de categorias da edição selecionada
- Indicador de quantas categorias o usuário já votou

**Página de Categoria**
- Lista de indicados com nome e empresa
- Botão de voto (1 voto por categoria por usuário)
- Voto registrado fica destacado visualmente
- Campo bloqueado quando `voting_closes_at` é ultrapassado

**Página de Resultados**
- Visível apenas quando `results_visible = true`
- Exibe percentual de votos da comunidade por indicado
- Destaca o vencedor oficial do TGA (dados históricos do dataset)

### 4.3 Painel Admin

- **CRUD de Edições** — criar, editar e excluir edições (campos: ano, `voting_closes_at`)
- **CRUD de Categorias** — adicionar/remover categorias por edição
- **CRUD de Indicados** — adicionar/remover indicados por categoria (nome + empresa + flag `winner`)
- **Revelar Resultados** — seta `results_visible = true` para uma edição
- **Encerrar Votação** — seta `voting_closes_at = now()` antecipadamente

---

## 5. Modelo de Dados

```sql
users
  id            SERIAL PRIMARY KEY
  email         VARCHAR UNIQUE NOT NULL
  password_hash VARCHAR NOT NULL
  role          VARCHAR DEFAULT 'user'   -- 'user' | 'admin'
  created_at    TIMESTAMP DEFAULT now()

editions
  id               SERIAL PRIMARY KEY
  year             INTEGER UNIQUE NOT NULL
  voting_closes_at TIMESTAMP
  results_visible  BOOLEAN DEFAULT false

categories
  id         SERIAL PRIMARY KEY
  edition_id INTEGER REFERENCES editions(id) ON DELETE CASCADE
  name       VARCHAR NOT NULL

nominees
  id          SERIAL PRIMARY KEY
  category_id INTEGER REFERENCES categories(id) ON DELETE CASCADE
  name        VARCHAR NOT NULL
  company     VARCHAR
  winner      BOOLEAN DEFAULT false   -- vencedor oficial do TGA

votes
  id          SERIAL PRIMARY KEY
  user_id     INTEGER REFERENCES users(id)
  category_id INTEGER REFERENCES categories(id)
  nominee_id  INTEGER REFERENCES nominees(id)
  created_at  TIMESTAMP DEFAULT now()
  UNIQUE (user_id, category_id)       -- 1 voto por categoria por usuário
```

---

## 6. Arquitetura

```
/tga-app
├── /client                  # React + Vite
│   ├── /src
│   │   ├── /pages           # Home, Edition, Category, Results, Login, Admin
│   │   ├── /components      # UI reutilizável
│   │   ├── /context         # AuthContext
│   │   └── /services        # Axios + interceptors de token
│   └── vite.config.js
│
└── /server                  # Node.js + Express
    ├── /routes              # auth, editions, votes, admin
    ├── /middleware          # requireAuth, requireAdmin
    ├── /db                  # conexão PostgreSQL + migrations
    ├── /seed                # importa the_game_awards.csv
    └── index.js
```

---

## 7. API Endpoints

### Auth
```
POST /auth/register    Cadastro de usuário
POST /auth/login       Login → tokens
POST /auth/refresh     Renova access token
POST /auth/logout      Invalida refresh token
```

### Edições e Dados
```
GET  /editions                            Lista todas as edições
GET  /editions/:id/categories             Categorias de uma edição
GET  /editions/:id/categories/:catId      Indicados de uma categoria
GET  /editions/:id/results                Resultados (só se results_visible = true)
```

### Votação
```
POST /votes            Registra voto { category_id, nominee_id }
GET  /votes/me         Votos do usuário autenticado
```

### Admin
```
POST   /admin/editions                      Cria edição
PUT    /admin/editions/:id                  Edita edição (inclui revelar resultados)
DELETE /admin/editions/:id                  Remove edição

POST   /admin/editions/:id/categories       Cria categoria
DELETE /admin/categories/:id                Remove categoria

POST   /admin/categories/:id/nominees       Cria indicado
DELETE /admin/nominees/:id                  Remove indicado
```

---

## 8. Regras de Negócio

1. Toda rota (exceto `/auth/*`) exige access token válido
2. Rotas `/admin/*` exigem `role = 'admin'`
3. Um usuário só pode votar uma vez por categoria (constraint no banco)
4. O backend rejeita votos quando `voting_closes_at < now()`
5. O endpoint de resultados retorna 403 se `results_visible = false`
6. O seed script popula o banco com os dados do CSV na primeira execução; execuções subsequentes são idempotentes

---

## 9. Seed do Dataset

O arquivo `data/the_game_awards.csv` contém colunas:

```
year, category, nominee, company, winner, voted
```

O script de seed:
1. Cria uma `edition` para cada `year` distinto
2. Cria `categories` por `(year, category)`
3. Cria `nominees` com `winner = true/false` e `company`
4. Ignora registros já existentes (upsert seguro)

---

## 10. Fora de Escopo (v1)

- Sistema de comentários ou reviews
- Perfil público de usuário
- Integração com API externa do TGA
- Notificações por e-mail
- Modo dark/light theme configurável
- Internacionalização (i18n)
