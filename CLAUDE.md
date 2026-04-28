# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Full-stack app for exploring The Game Awards (TGA) history and simulating community voting. Users vote per category per edition; results are hidden until an admin reveals them. Historical data (2014–present) lives in `data/the_game_awards.csv` and is imported via seed script.

See `PRD.md` for the full specification.

## Structure

```
/tga-app
├── /client        # React + Vite SPA
└── /server        # Node.js + Express REST API
data/
  the_game_awards.csv   # seed source — year,category,nominee,company,winner,voted
```

## Commands

```bash
# Install all dependencies (run from repo root)
npm install --workspaces

# Start both client and server in dev mode
npm run dev

# Client only (port 5173)
npm run dev --workspace=client

# Server only (port 3000)
npm run dev --workspace=server

# Run server tests
npm test --workspace=server

# Run a single test file
npx jest --testPathPattern=<filename> --workspace=server

# Seed the database (imports CSV into PostgreSQL)
npm run seed --workspace=server

# Run database migrations
npm run migrate --workspace=server
```

## Architecture

### Auth Flow
- `POST /auth/login` returns a short-lived **access token** (JWT, 15 min) in the response body and a **refresh token** (7 days) as an `httpOnly` cookie.
- All protected routes require the access token in `Authorization: Bearer <token>`.
- The client uses an Axios interceptor to call `POST /auth/refresh` silently when a 401 is received, then retries the original request.

### Authorization Layers
Two Express middlewares gate every route:
- `requireAuth` — validates the access token; applied to all routes except `/auth/*`
- `requireAdmin` — checks `user.role === 'admin'`; applied to all `/admin/*` routes

### Voting Rules (enforced server-side)
- Unique constraint `(user_id, category_id)` prevents double voting at the DB level.
- Server rejects votes when `editions.voting_closes_at < NOW()`.
- Results endpoint (`GET /editions/:id/results`) returns 403 if `editions.results_visible = false`.

### Database
PostgreSQL. Key tables and their relationships:

```
editions → categories → nominees
users → votes → (categories, nominees)
```

The `winner` boolean on `nominees` stores the official TGA result from the CSV — it is separate from community vote counts.

### Seed Script
Reads `data/the_game_awards.csv` and upserts `editions`, `categories`, and `nominees`. Safe to re-run (idempotent). The `voted` column in the CSV (`jury`/`fan`) is informational only and not stored.

### Frontend State
- `AuthContext` holds the current user and exposes `login`/`logout`.
- Zustand (or Context API) for global data that multiple pages need (edition list, user votes).
- All API calls go through a central Axios instance in `/client/src/services/api.js`.
