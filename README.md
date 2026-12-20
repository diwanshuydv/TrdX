# TrdX: Competitive Trading Arena

Blind historical replay battles with live Elo, a fair-play Composite Arena Score and an algorithmic post-mortem. One engine, two markets:

- **India mode:** ₹5,00,000 paper capital, NSE-style costs (brokerage, STT, exchange, SEBI, GST, stamp duty), inter-college leagues and the prop-desk talent pipeline. Non-RMG: no deposits, wagers or cash prizes.
- **Global mode:** $100,000 virtual capital on FX, gold and index CFDs, broker-sponsored tournaments and prop-evaluation challenges with anti-hedging enforcement.

## Run it

```bash
npm install
cp .env.example .env.local   # set MATCH_SECRET
npm run dev                  # http://localhost:3000
npm test                     # engine unit tests (vitest)
npm run build
```

## Architecture

```
src/
  app/
    (site)/                 marketing + app pages with navbar/footer
      page.tsx              landing
      arena/                lobby, quick play, duel generator
      leaderboard/          global / India / inter-college
      tournaments/          leagues, pipeline, sponsored arenas, prop challenges
      profile/              analytics, heatmap, skill scorecard
      pricing/              plans, comparison, demo checkout
    (terminal)/arena/play/[matchId]/   full-bleed blind replay terminal
    api/
      scenarios/            masked scenario list + blind candles
      match/start           issues a signed match token
      match/score           server-authoritative replay, scoring, reveal
  lib/engine/               deterministic simulation core (shared client/server)
    generator.ts            regime-script OHLCV synthesiser (GARCH vol, events)
    scenarios/              scripts + blind masking (server only)
    fees.ts                 India statutory costs, Global spread/commission, slippage
    portfolio.ts            netting match engine: fills, brackets, trades, equity
    scoring.ts              Composite Arena Score
    integrity.ts            anti-hedging / correlated-trade / mirror-account checks
    elo.ts                  ratings, K-factor, tiers
    ghost.ts                deterministic opponent ghosts
    postmortem.ts           behavioural debrief
    service.ts              scoring service used by the API routes
    token.ts                HMAC match tokens (server only)
  store/                    Zustand: app prefs + history, live match state
  components/               ui, shell, landing, terminal, arena, leaderboard, ...
```

### Blind-mode guarantees

- Clients never import `lib/engine/scenarios`; they receive masked candles (prices rebased to 1000, neutral time axis) and opaque scenario ids.
- Global spreads are keyed by asset class, so the client computes exact costs without learning the instrument.
- The reveal is only returned by `POST /api/match/score`, which requires a signed token and enough elapsed wall-clock time for the bars being scored.
- Fills execute at the last fully printed close; bars print whole, so there is no hidden intra-bar information.

### Production notes

- Persist match tokens, actions and results in PostgreSQL to enforce one ranked play per scenario per user and to back real leaderboards (`lib/leaderboard/data.ts` is a deterministic stand-in with the same row shape).
- Scenario candles are synthetic reconstructions modelled on documented sessions, not exchange tick data.
- Sponsor names (Contoso, Fabrikam, Northwind) are placeholders. Checkout is a demo that never collects payment details; integrate a provider's hosted payment page.

Charts by [TradingView Lightweight Charts™](https://www.tradingview.com/lightweight-charts/).
