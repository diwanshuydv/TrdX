import { beforeAll, describe, expect, it } from "vitest";
import {
  emailError,
  handleError,
  normalizeEmail,
  passwordError,
  passwordStrength,
  slugifyHandle,
} from "@/lib/account/types";
import type { MatchRecord } from "@/lib/account/record";

// Each test file gets its own in-memory database.
process.env.TRDX_DB_PATH = ":memory:";

describe("account validation", () => {
  it("normalises and validates emails", () => {
    expect(normalizeEmail("  Trader@Example.COM ")).toBe("trader@example.com");
    expect(emailError("trader@example.com")).toBeNull();
    expect(emailError("not-an-email")).not.toBeNull();
  });

  it("requires 8+ characters with a letter and a number", () => {
    expect(passwordError("short1")).not.toBeNull();
    expect(passwordError("lettersonly")).not.toBeNull();
    expect(passwordError("goodpass42")).toBeNull();
    expect(passwordStrength("Goodpass42!long")).toBe(4);
  });

  it("builds valid handles", () => {
    expect(slugifyHandle("Asha Rao")).toBe("asha_rao");
    expect(handleError(slugifyHandle("A"))).toBeNull();
    expect(handleError("Bad Handle")).not.toBeNull();
  });
});

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const { hashPassword, verifyPassword } = await import("@/lib/server/auth");
    const hash = await hashPassword("goodpass42");
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("goodpass42", hash)).toBe(true);
    expect(await verifyPassword("goodpass43", hash)).toBe(false);
    // Same password, different salt.
    expect(await hashPassword("goodpass42")).not.toBe(hash);
  });
});

describe("user repository", () => {
  let users: typeof import("@/lib/server/users");
  beforeAll(async () => {
    users = await import("@/lib/server/users");
  });

  const record = (matchId: string, eloAfter: number, outcome: 0 | 0.5 | 1): MatchRecord => ({
    matchId,
    playedAt: new Date().toISOString(),
    market: "india",
    format: "blitz",
    scenarioTitle: "Test",
    assetName: "Test",
    netPnl: 100,
    netReturnPct: 0.5,
    score: 600,
    grade: "B",
    outcome,
    eloDelta: eloAfter - 1200,
    eloAfter,
    maxDrawdownPct: 1,
    trades: 3,
    wins: 2,
    longTrades: 2,
    longWins: 1,
    shortTrades: 1,
    shortWins: 1,
    archetype: "The Disciplined",
    behaviorScore: 70,
    integrity: "verified",
  });

  it("creates accounts with unique emails and handles", () => {
    const a = users.createUser({ email: "a@example.com", passwordHash: "x", displayName: "Asha", handle: "asha", mode: "global" });
    expect(a.elo).toBe(1200);
    expect(a.settings.mode).toBe("global");
    expect(users.emailTaken("A@EXAMPLE.com")).toBe(true);
    expect(users.uniqueHandle("asha")).toBe("asha2");
  });

  it("records each match once and moves the rating", () => {
    const u = users.createUser({ email: "b@example.com", passwordHash: "x", displayName: "Bo", handle: "bo", mode: "india" });
    expect(users.recordMatchResult(u.id, record("m1", 1216, 1))).toBe(true);
    expect(users.recordMatchResult(u.id, record("m1", 1232, 1))).toBe(false);
    expect(users.recordMatchResult(u.id, record("m2", 1205, 0))).toBe(true);
    const after = users.findUserById(u.id)!;
    expect(after.elo).toBe(1205);
    expect(after.peakElo).toBe(1216);
    expect(after.gamesPlayed).toBe(2);
    expect(after.wins).toBe(1);
    expect(users.listMatches(u.id).map((m) => m.matchId).sort()).toEqual(["m1", "m2"]);
  });

  it("cleans unknown settings and deletes history with the account", () => {
    const u = users.createUser({ email: "c@example.com", passwordHash: "x", displayName: "Cy", handle: "cy", mode: "india" });
    expect(users.cleanSettings({ mode: "mars", blindMode: false, extra: 1 })).toEqual({
      mode: "india",
      blindMode: false,
      defaultFormat: "blitz",
      publicProfile: true,
      showOnLeaderboard: true,
    });
    users.recordMatchResult(u.id, record("m9", 1210, 1));
    users.deleteUser(u.id);
    expect(users.findUserById(u.id)).toBeNull();
    expect(users.listMatches(u.id)).toEqual([]);
  });
});
