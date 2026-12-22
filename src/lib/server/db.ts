import { mkdirSync } from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

/**
 * Account database (server only).
 *
 * Uses Node's built-in SQLite, so there is no extra dependency and no
 * separate database server in development. The file lives at
 * `.data/trdx.db` unless TRDX_DB_PATH points elsewhere.
 *
 * Serverless hosts (Vercel and similar) do not keep local files between
 * requests. Before deploying there, move these queries to a hosted
 * database such as Postgres; the rest of the app only talks to
 * `lib/server/users.ts`, so that is the one file to port.
 */

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id                  TEXT PRIMARY KEY,
  email               TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash       TEXT NOT NULL,
  display_name        TEXT NOT NULL,
  handle              TEXT NOT NULL UNIQUE COLLATE NOCASE,
  college             TEXT,
  country             TEXT,
  bio                 TEXT,
  elo                 INTEGER NOT NULL,
  peak_elo            INTEGER NOT NULL,
  games_played        INTEGER NOT NULL DEFAULT 0,
  wins                INTEGER NOT NULL DEFAULT 0,
  is_pro              INTEGER NOT NULL DEFAULT 0,
  settings            TEXT NOT NULL DEFAULT '{}',
  joined_tournaments  TEXT NOT NULL DEFAULT '[]',
  created_at          TEXT NOT NULL,
  password_changed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id           TEXT PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at   INTEGER NOT NULL,
  last_seen_at INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL,
  user_agent   TEXT
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS password_resets (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS matches (
  user_id   TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  match_id  TEXT NOT NULL,
  played_at TEXT NOT NULL,
  market    TEXT NOT NULL,
  record    TEXT NOT NULL,
  PRIMARY KEY (user_id, match_id)
);
CREATE INDEX IF NOT EXISTS matches_user_played ON matches(user_id, played_at DESC);
`;

function open(): DatabaseSync {
  const file = process.env.TRDX_DB_PATH || path.join(process.cwd(), ".data", "trdx.db");
  if (file !== ":memory:") mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
  db.exec(SCHEMA);
  return db;
}

// Reuse one connection across hot reloads in development.
const g = globalThis as unknown as { __trdxDb?: DatabaseSync };

export function db(): DatabaseSync {
  g.__trdxDb ??= open();
  return g.__trdxDb;
}

/** Run `fn` inside a transaction, rolling back if it throws. */
export function transaction<T>(fn: () => T): T {
  const d = db();
  d.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    d.exec("COMMIT");
    return out;
  } catch (err) {
    d.exec("ROLLBACK");
    throw err;
  }
}
