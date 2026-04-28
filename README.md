# The Game Awards App

Full-stack application for exploring The Game Awards (TGA) history and simulating community voting. Users vote per category per edition; results are hidden until an admin reveals them.

## Tech Stack

- **Frontend:** React + Vite (SPA, port 5173)
- **Backend:** Node.js + Express REST API (port 3000)
- **Database:** PostgreSQL
- **Auth:** JWT (access token 15 min + refresh token 7 days via httpOnly cookie)

## Project Structure

```
/tga-app
├── /client                  # React + Vite
│   └── /src
│       ├── /pages           # Home, Edition, Category, Results, Login, Admin
│       ├── /components      # Reusable UI
│       ├── /context         # AuthContext
│       └── /services        # Axios + token interceptors
└── /server                  # Node.js + Express
    ├── /routes              # auth, editions, votes, admin
    ├── /middleware          # requireAuth, requireAdmin
    ├── /db                  # PostgreSQL connection + migrations
    └── /seed                # CSV import script
data/
  the_game_awards.csv        # Historical data 2014–present
```

## Getting Started

### Prerequisites

- Node.js 18+
- PostgreSQL running locally
- A `.env` file in `/server` with your DB credentials and JWT secrets

### Install

```bash
npm install --workspaces
```

### Database Setup

```bash
# Run migrations
npm run migrate --workspace=server

# Seed historical TGA data (2014–present)
npm run seed --workspace=server
```

### Run in Development

```bash
# Start both client and server
npm run dev

# Client only (port 5173)
npm run dev --workspace=client

# Server only (port 3000)
npm run dev --workspace=server
```

## Features

### Users
- Browse all TGA editions (2014–present) with voting status
- View categories and nominees per edition
- Cast one vote per category (locked after deadline)
- View community results when revealed by an admin

### Admin Panel
- CRUD for editions, categories, and nominees
- Reveal results per edition (`results_visible = true`)
- Close voting early (`voting_closes_at = now()`)

## API Overview

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/auth/register` | Register user |
| POST | `/auth/login` | Login → tokens |
| POST | `/auth/refresh` | Renew access token |
| POST | `/auth/logout` | Invalidate refresh token |

### Editions & Data
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/editions` | List all editions |
| GET | `/editions/:id/categories` | Categories for an edition |
| GET | `/editions/:id/categories/:catId` | Nominees for a category |
| GET | `/editions/:id/results` | Results (403 if not revealed) |

### Voting
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/votes` | Cast vote `{ category_id, nominee_id }` |
| GET | `/votes/me` | Current user's votes |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST/PUT/DELETE | `/admin/editions` | Manage editions |
| POST/DELETE | `/admin/editions/:id/categories` | Manage categories |
| POST/DELETE | `/admin/categories/:id/nominees` | Manage nominees |

## Business Rules

1. All routes except `/auth/*` require a valid access token
2. Routes under `/admin/*` require `role = 'admin'`
3. One vote per user per category (enforced by DB unique constraint)
4. Votes are rejected server-side when `voting_closes_at < now()`
5. Results endpoint returns 403 when `results_visible = false`
6. Seed script is idempotent — safe to re-run

## Database Schema

```
editions → categories → nominees
users → votes → (categories, nominees)
```

Key constraint: `UNIQUE (user_id, category_id)` on the `votes` table prevents double voting.

## Tests

```bash
# Run all server tests
npm test --workspace=server

# Run a single test file
npx jest --testPathPattern=<filename> --workspace=server
```
