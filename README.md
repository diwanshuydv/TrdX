# TrdX

[![CI](https://github.com/diwanshuydv/TrdX/actions/workflows/ci.yml/badge.svg)](https://github.com/diwanshuydv/TrdX/actions/workflows/ci.yml)

A competitive trading arena on hidden market history. You get a reconstructed past session with the ticker and date masked, trade it against a simulated rival, then see what it was and what your fills say about you. Virtual capital only.

- **Two markets.** India (₹5,00,000, NSE-style brokerage and taxes) and Global ($100,000, FX, gold and index with spread and commission).
- **Server-side scoring.** The browser sends orders, and the server recomputes every fill, the score and the Elo change.
- **Accounts.** Email and password login, public profiles, privacy settings, data export and account deletion.
- **Leaderboard.** Real players and college teams, from stored battles.

## Run it locally

Needs Node 24 or newer. No database server or keys are needed in development.

```bash
npm install
npm run dev        # http://localhost:3000
```

Password reset emails are printed to the terminal in development.

| Command | What it does |
| --- | --- |
| `npm test` | Unit tests |
| `npm run lint` / `npm run typecheck` | Static checks |
| `npm run build` | Production build |

## Deploy

The app stores accounts in a SQLite file, so it needs **one server with a persistent disk**. Serverless hosts such as Vercel lose that file; to use one, first port `src/lib/server/users.ts` and `db.ts` to a hosted database.

On any Linux server with Docker, with your domain pointing at it:

```bash
git clone https://github.com/diwanshuydv/TrdX.git && cd TrdX
cp .env.example .env     # set DOMAIN and MATCH_SECRET at least
docker compose up -d --build
```

Caddy gets the HTTPS certificate. The `Dockerfile` also works on hosts that offer volumes (Railway, Fly.io, Render): mount one at `/data`, use `/api/health` as the health check, and set the variables from `.env.example`. The `NEXT_PUBLIC_` ones are build arguments. Run a single instance.

If more than one proxy sits in front of the app, for example Cloudflare plus Caddy, set `TRUSTED_PROXY_HOPS` so login limits see the real address.

### Back up the database

```bash
docker compose exec app node -e "new (require('node:sqlite').DatabaseSync)('/data/trdx.db').exec(\"VACUUM INTO '/data/backup.db'\")"
docker compose cp app:/data/backup.db "./trdx-$(date +%F).db"
docker compose exec app rm /data/backup.db
```

## How it fits together

```
src/
  app/(site)/        landing, arena lobby, leaderboard, profiles, settings, legal
  app/(auth)/        login, signup, password reset
  app/(terminal)/    the blind replay terminal
  app/api/           auth, account, match, leaderboard and health routes
  lib/engine/        deterministic simulation: candles, fills, fees, scoring, Elo, debrief
  lib/server/        database, sessions, throttling, email (server only)
  store/             Zustand state for the app and the live match
  proxy.ts           sends signed-out visitors to /login
```

## Known limits

- **Scenarios.** There are eight, four per market, and they can be replayed. A returning player will recognise them, and a replay still moves Elo.
- **Cheating.** The browser receives the whole masked session when a match opens, so a technical player can read ahead. Do not attach prizes to rankings until bars are streamed from the server.
- **Daily limit.** The free battle count is kept in the browser, so it is a nudge and not enforced.
- **Rivals.** Opponents are rule-based simulations. Friend duels share a scenario; they are not live head-to-head.
- **Pro.** Not on sale. There is no payment integration.

Charts by [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/).
