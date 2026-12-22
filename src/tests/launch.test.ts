import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { MatchRecord } from "@/lib/account/record";
import { collegeStandings } from "@/lib/leaderboard/data";
import { issueMatchToken, matchSecretProblem, verifyMatchToken } from "@/lib/engine/token";

process.env.TRDX_DB_PATH = ":memory:";

let users: typeof import("@/lib/server/users");
let auth: typeof import("@/lib/server/auth");
beforeAll(async () => {
  users = await import("@/lib/server/users");
  auth = await import("@/lib/server/auth");
});
afterEach(() => vi.unstubAllEnvs());

let seq = 0;
const newUser = (displayName = "Player") => {
  seq++;
  return users.createUser({ email: `u${seq}@example.com`, passwordHash: "x", displayName, handle: `launch_${seq}`, mode: "india" });
};
const record = (over: Partial<MatchRecord> = {}): MatchRecord => ({
  matchId: `match-${++seq}`,
  playedAt: new Date().toISOString(),
  market: "india",
  format: "blitz",
  scenarioTitle: "Test",
  assetName: "Test",
  netPnl: 0,
  netReturnPct: 0,
  score: 600,
  grade: "B",
  outcome: 1,
  eloDelta: 10,
  eloAfter: 1210,
  maxDrawdownPct: 2,
  trades: 3,
  wins: 2,
  longTrades: 2,
  longWins: 1,
  shortTrades: 1,
  shortWins: 1,
  archetype: "Test",
  behaviorScore: 70,
  integrity: "verified",
  ...over,
});
const from = (forwarded: string) => new Request("http://localhost/", { headers: { "x-forwarded-for": forwarded } });

describe("match signing", () => {
  it("refuses to sign with the public development secret in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("MATCH_SECRET", "");
    expect(() => issueMatchToken("m", "u", 1)).toThrow(/MATCH_SECRET/);
    vi.stubEnv("MATCH_SECRET", "too-short");
    expect(matchSecretProblem()).toMatch(/at least/);
    vi.stubEnv("MATCH_SECRET", "x".repeat(44));
    expect(verifyMatchToken(issueMatchToken("m", "u", 1))).toEqual({ matchId: "m", userId: "u", startedAt: 1 });
  });
});

describe("password reset", () => {
  it("lets a link work once, for its owner only", () => {
    const u = newUser();
    const first = auth.createResetToken(u.id);
    const second = auth.createResetToken(u.id);
    expect(auth.consumeResetToken("nonsense")).toBeNull();
    expect(auth.consumeResetToken(first)).toBe(u.id);
    expect(auth.consumeResetToken(first)).toBeNull();
    // Using one link cancels the player's other outstanding links.
    expect(auth.consumeResetToken(second)).toBeNull();
  });

  it("rejects expired links", () => {
    const u = newUser();
    const token = auth.createResetToken(u.id);
    vi.useFakeTimers({ now: Date.now() + (auth.RESET_MINUTES + 1) * 60_000 });
    expect(auth.consumeResetToken(token)).toBeNull();
    vi.useRealTimers();
  });
});

describe("throttling", () => {
  it("uses the address our proxy saw, not one the client made up", () => {
    expect(auth.ipKey(from("1.1.1.1, 9.9.9.9"), "x")).toBe(auth.ipKey(from("2.2.2.2, 9.9.9.9"), "x"));
    vi.stubEnv("TRUSTED_PROXY_HOPS", "2");
    expect(auth.ipKey(from("8.8.8.8, 10.0.0.1"), "x")).toBe("x|8.8.8.8");
  });

  it("blocks after the limit", () => {
    expect(auth.throttled("k", 2)).toBe(0);
    auth.recordAttempt("k");
    auth.recordAttempt("k");
    expect(auth.throttled("k", 2)).toBeGreaterThan(0);
  });
});

describe("leaderboard", () => {
  it("lists real players only and respects privacy settings", () => {
    const top = newUser("Top");
    const hidden = newUser("Hidden");
    const priv = newUser("Private");
    const idle = newUser("Idle");
    users.recordMatchResult(top.id, record({ eloAfter: 1500, score: 700 }));
    users.recordMatchResult(top.id, record({ eloAfter: 1510, score: 800 }));
    users.recordMatchResult(hidden.id, record({ eloAfter: 1900 }));
    users.recordMatchResult(priv.id, record({ eloAfter: 1300 }));
    users.updateUser(hidden.id, { settings: { ...hidden.settings, showOnLeaderboard: false } });
    users.updateUser(priv.id, { settings: { ...priv.settings, publicProfile: false } });

    const rows = users.listLeaders();
    expect(rows.map((r) => r.name)).toEqual(["Top", "Private"]);
    expect(rows[0]).toMatchObject({ elo: 1510, composite: 750, battles: 2, profileHandle: top.handle, verified: false });
    expect(rows[1].profileHandle).toBeNull();
    expect(rows.some((r) => r.userId === idle.id)).toBe(false);
  });

  it("averages college teams", () => {
    const base = { profileHandle: null, market: "india" as const, composite: 500, avgMaxDrawdown: 2, battles: 4, wins: 2, verified: false };
    const teams = collegeStandings([
      { ...base, name: "A", college: "One", elo: 1200 },
      { ...base, name: "B", college: "One", elo: 1400 },
      { ...base, name: "C", college: "Two", elo: 1350 },
      { ...base, name: "D", college: null, elo: 2000 },
    ]);
    expect(teams.map((t) => [t.name, t.avgElo, t.members])).toEqual([["Two", 1350, 1], ["One", 1300, 2]]);
  });
});
