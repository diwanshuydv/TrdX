import { ASSETS } from "@/lib/market/config";
import type {
  MarketMode,
  MaskedScenario,
  Scenario,
  ScenarioScript,
  ScenarioSummary,
} from "@/lib/types/domain";
import { generateCandles, maskCandles } from "../generator";
import { hashString } from "../rng";
import { GLOBAL_SCRIPTS } from "./global";
import { INDIA_SCRIPTS } from "./india";
import { PACKS } from "./packs";

export { PACKS } from "./packs";

/** Blind clients always see prices rebased so the first open is this value. */
export const MASK_BASE_PRICE = 1000;
export const MASK_PRECISION = 2;

const SCRIPTS: ScenarioScript[] = [...INDIA_SCRIPTS, ...GLOBAL_SCRIPTS];

/**
 * Opaque public id, e.g. "s9k2m4xq". Internal ids carry the event name and
 * year, so they never leave the server while a match is blind.
 */
export function publicIdFor(id: string): string {
  const a = hashString(`pub:${id}`).toString(36);
  const b = hashString(`id:${id}:v1`).toString(36);
  return `s${(a + b).slice(0, 10)}`;
}

const BY_ID = new Map(SCRIPTS.map((s) => [s.id, s]));
const BY_PUBLIC_ID = new Map(SCRIPTS.map((s) => [publicIdFor(s.id), s]));

/** Accepts either an internal id or a public id. */
export function resolveScriptId(idOrPublic: string): string | null {
  if (BY_ID.has(idOrPublic)) return idOrPublic;
  return BY_PUBLIC_ID.get(idOrPublic)?.id ?? null;
}

const scenarioCache = new Map<string, Scenario>();
const maskedCache = new Map<string, MaskedScenario>();

/** Stable, non-reversible label such as "SCN-7F3A-K2". */
export function maskedLabelFor(id: string): string {
  const h = hashString(id).toString(36).toUpperCase().padStart(7, "0");
  return `SCN-${h.slice(0, 4)}-${h.slice(4, 6)}`;
}

export function listScripts(market?: MarketMode): ScenarioScript[] {
  return market ? SCRIPTS.filter((s) => s.market === market) : SCRIPTS.slice();
}

export function hasScenario(idOrPublic: string): boolean {
  return resolveScriptId(idOrPublic) !== null;
}

export function getScenario(idOrPublic: string): Scenario | null {
  const id = resolveScriptId(idOrPublic);
  if (!id) return null;
  const cached = scenarioCache.get(id);
  if (cached) return cached;
  const script = BY_ID.get(id);
  if (!script) return null;
  const asset = ASSETS[script.assetSymbol];
  if (!asset) throw new Error(`Unknown asset ${script.assetSymbol} in scenario ${id}`);
  const scenario: Scenario = {
    id: script.id,
    publicId: publicIdFor(script.id),
    market: script.market,
    asset,
    pack: PACKS[script.packId],
    difficulty: script.difficulty,
    seed: script.seed,
    timeframeSec: script.timeframeSec,
    maskedLabel: maskedLabelFor(script.id),
    candles: generateCandles(script, asset.tickSize),
    reveal: script.reveal,
  };
  scenarioCache.set(id, scenario);
  return scenario;
}

/** The blind view: rebased prices, neutral time axis, no asset or reveal. */
export function getMaskedScenario(idOrPublic: string): MaskedScenario | null {
  const id = resolveScriptId(idOrPublic);
  if (!id) return null;
  const cached = maskedCache.get(id);
  if (cached) return cached;
  const s = getScenario(id);
  if (!s) return null;
  const masked: MaskedScenario = {
    id: s.publicId,
    market: s.market,
    maskedLabel: s.maskedLabel,
    difficulty: s.difficulty,
    timeframeSec: s.timeframeSec,
    pricePrecision: MASK_PRECISION,
    candles: maskCandles(s.candles, MASK_BASE_PRICE, MASK_PRECISION),
    barCount: s.candles.length,
  };
  maskedCache.set(id, masked);
  return masked;
}

const CLASSIFIED_PACK = {
  id: "classified",
  title: "Classified",
  blurb: "Pack and event are revealed at the final bell.",
} as const;

export function summarize(script: ScenarioScript, blind: boolean): ScenarioSummary {
  const pack = blind ? { ...CLASSIFIED_PACK } : PACKS[script.packId];
  let barCount = 0;
  for (const seg of script.segments) barCount += seg.bars;
  return {
    id: publicIdFor(script.id),
    market: script.market,
    maskedLabel: maskedLabelFor(script.id),
    difficulty: script.difficulty,
    pack,
    barCount,
    ...(blind ? {} : { title: script.reveal.title }),
  };
}

export function listSummaries(market: MarketMode, blind = true): ScenarioSummary[] {
  return listScripts(market).map((s) => summarize(s, blind));
}

/** Deterministic default scenario for a market (used by the landing preview). */
export function featuredScenarioId(market: MarketMode): string {
  return publicIdFor(market === "india" ? "in-election-2024" : "gl-gbp-flash-2016");
}
