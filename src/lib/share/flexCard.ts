/**
 * Shareable "Flex / Tilt" card, rendered with Canvas 2D (no DOM capture
 * library). Produces a 1080×1350 PNG (4:5, the Instagram feed and LinkedIn
 * sweet spot) that also previews well on X.
 */

export interface FlexCardData {
  variant: "flex" | "tilt" | "draw";
  handle: string;
  tierLabel: string;
  tierColor: string;
  elo: number;
  eloDelta: number;
  returnPct: number;
  pnlLabel: string;
  score: number;
  grade: string;
  scenarioTitle: string;
  scenarioDate: string;
  archetype: string;
  trades: number;
  winRate: number;
  maxDrawdownPct: number;
  opponent: string;
  equity: number[];
  url: string;
}

const W = 1080;
const H = 1350;
const C = {
  bg: "#060918",
  surface: "#0C1122",
  line: "rgba(255,255,255,0.08)",
  hi: "#F3F6FB",
  mid: "#A4AEC4",
  lo: "#6C7691",
  profit: "#2EBD59",
  loss: "#EF4444",
  gold: "#F59E0B",
};

function fonts(): { sans: string; mono: string } {
  if (typeof document === "undefined") return { sans: "sans-serif", mono: "monospace" };
  const root = getComputedStyle(document.documentElement);
  const sans = root.getPropertyValue("--font-inter").trim() || "Inter, sans-serif";
  const mono = root.getPropertyValue("--font-jetbrains").trim() || "JetBrains Mono, monospace";
  return { sans, mono };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const sign = (v: number) => (v > 0 ? "+" : v < 0 ? "−" : "");

const WORDMARK_SRC = "/brand/trdx-wordmark.png";
const WORDMARK_RATIO = 842 / 240;
let wordmark: Promise<HTMLImageElement | null> | null = null;

function loadWordmark(): Promise<HTMLImageElement | null> {
  wordmark ??= new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = WORDMARK_SRC;
  });
  return wordmark;
}

/** Draws the TrdX wordmark with its cap height sitting on `baseline`; returns the drawn width. */
async function drawWordmark(ctx: CanvasRenderingContext2D, x: number, baseline: number, height: number, sans: string): Promise<number> {
  const img = await loadWordmark();
  if (img) {
    const w = height * WORDMARK_RATIO;
    ctx.drawImage(img, x, baseline - height, w, height);
    return w;
  }
  ctx.font = `700 italic ${height}px ${sans}`;
  ctx.fillStyle = C.profit;
  ctx.fillText("T", x, baseline);
  const tw = ctx.measureText("T").width;
  ctx.fillStyle = C.hi;
  ctx.fillText("rdX", x + tw, baseline);
  return tw + ctx.measureText("rdX").width;
}

export async function renderFlexCard(d: FlexCardData): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;
  const { sans, mono } = fonts();
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");

  const accent = d.variant === "flex" ? C.profit : d.variant === "tilt" ? C.loss : C.gold;
  // Numbers are coloured by their own sign; the FLEX/TILT tag reflects the battle outcome.
  const pnlColor = d.returnPct >= 0 ? C.profit : C.loss;

  // Background, grid and accent glow
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x += 54) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, H);
    ctx.stroke();
  }
  for (let y = 0; y <= H; y += 54) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(W, y + 0.5);
    ctx.stroke();
  }
  const glow = ctx.createRadialGradient(W / 2, 360, 0, W / 2, 360, 620);
  glow.addColorStop(0, d.variant === "flex" ? "rgba(46, 189, 89,0.16)" : d.variant === "tilt" ? "rgba(239,68,68,0.14)" : "rgba(245,158,11,0.14)");
  glow.addColorStop(1, "rgba(6,9,24,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H);

  // Header
  ctx.textBaseline = "alphabetic";
  const mark1 = await drawWordmark(ctx, 72, 120, 40, sans);
  ctx.fillStyle = C.lo;
  ctx.font = `500 24px ${sans}`;
  ctx.fillText("BLIND REPLAY ARENA", 72 + mark1 + 28, 116);

  const tag = d.variant === "flex" ? "FLEX" : d.variant === "tilt" ? "TILT" : "DRAW";
  ctx.font = `700 26px ${mono}`;
  const tw = ctx.measureText(tag).width + 44;
  roundRect(ctx, W - 72 - tw, 80, tw, 52, 26);
  ctx.fillStyle = d.variant === "flex" ? "rgba(46, 189, 89,0.14)" : d.variant === "tilt" ? "rgba(239,68,68,0.14)" : "rgba(245,158,11,0.14)";
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.5;
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.fillStyle = accent;
  ctx.fillText(tag, W - 72 - tw + 22, 116);

  // Hero number
  ctx.fillStyle = C.lo;
  ctx.font = `500 28px ${sans}`;
  ctx.fillText("NET RETURN", 72, 250);
  ctx.fillStyle = pnlColor;
  ctx.font = `700 168px ${mono}`;
  ctx.fillText(`${sign(d.returnPct)}${Math.abs(d.returnPct).toFixed(2)}%`, 64, 420);
  ctx.fillStyle = C.mid;
  ctx.font = `500 34px ${mono}`;
  ctx.fillText(d.pnlLabel, 72, 480);

  // Equity sparkline
  const sx = 72;
  const sy = 540;
  const sw = W - 144;
  const sh = 220;
  roundRect(ctx, sx, sy, sw, sh, 20);
  ctx.fillStyle = C.surface;
  ctx.fill();
  ctx.strokeStyle = C.line;
  ctx.stroke();
  const eq = d.equity.filter((v) => Number.isFinite(v));
  if (eq.length > 1) {
    const min = Math.min(...eq);
    const max = Math.max(...eq);
    const pad = 28;
    const px = (i: number) => sx + pad + (i / (eq.length - 1)) * (sw - pad * 2);
    const py = (v: number) => sy + pad + (1 - (v - min) / Math.max(1e-9, max - min)) * (sh - pad * 2);
    const area = ctx.createLinearGradient(0, sy, 0, sy + sh);
    area.addColorStop(0, d.returnPct < 0 ? "rgba(239,68,68,0.25)" : "rgba(46, 189, 89,0.25)");
    area.addColorStop(1, "rgba(15,19,28,0)");
    ctx.beginPath();
    ctx.moveTo(px(0), py(eq[0]));
    eq.forEach((v, i) => ctx.lineTo(px(i), py(v)));
    ctx.lineTo(px(eq.length - 1), sy + sh - pad);
    ctx.lineTo(px(0), sy + sh - pad);
    ctx.closePath();
    ctx.fillStyle = area;
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(px(0), py(eq[0]));
    eq.forEach((v, i) => ctx.lineTo(px(i), py(v)));
    ctx.strokeStyle = pnlColor;
    ctx.lineWidth = 4;
    ctx.lineJoin = "round";
    ctx.stroke();
    ctx.lineWidth = 1;
  }

  // Stat grid
  const stats: [string, string, string?][] = [
    ["ARENA SCORE", `${d.score}`, d.grade],
    ["ELO", `${d.elo}`, `${sign(d.eloDelta)}${Math.abs(d.eloDelta)}`],
    ["TRADES", `${d.trades}`, `${Math.round(d.winRate * 100)}% win`],
    ["MAX DD", `${d.maxDrawdownPct.toFixed(2)}%`],
  ];
  const gx = 72;
  const gy = 800;
  const cw = (W - 144 - 30) / 2;
  const ch = 150;
  stats.forEach(([label, value, sub], i) => {
    const x = gx + (i % 2) * (cw + 30);
    const y = gy + Math.floor(i / 2) * (ch + 24);
    roundRect(ctx, x, y, cw, ch, 20);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.stroke();
    ctx.fillStyle = C.lo;
    ctx.font = `500 22px ${sans}`;
    ctx.fillText(label, x + 28, y + 46);
    ctx.fillStyle = C.hi;
    ctx.font = `700 56px ${mono}`;
    ctx.fillText(value, x + 28, y + 114);
    if (sub) {
      const vw = ctx.measureText(value).width;
      ctx.font = `600 28px ${mono}`;
      ctx.fillStyle = label === "ELO" ? (d.eloDelta >= 0 ? C.profit : C.loss) : label === "ARENA SCORE" ? C.gold : C.mid;
      ctx.fillText(sub, x + 28 + vw + 16, y + 112);
    }
  });

  // Footer: scenario + identity
  ctx.fillStyle = C.hi;
  ctx.font = `600 32px ${sans}`;
  ctx.fillText(d.scenarioTitle, 72, 1180);
  ctx.fillStyle = C.lo;
  ctx.font = `500 24px ${sans}`;
  ctx.fillText(`${d.scenarioDate} · vs ${d.opponent} · ${d.archetype}`, 72, 1220);

  ctx.fillStyle = d.tierColor;
  ctx.font = `600 26px ${sans}`;
  ctx.fillText(`${d.tierLabel} · @${d.handle}`, 72, 1290);
  ctx.fillStyle = C.lo;
  ctx.font = `500 24px ${mono}`;
  const uw = ctx.measureText(d.url).width;
  ctx.fillText(d.url, W - 72 - uw, 1290);

  return canvas;
}

export function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not encode image"))), "image/png"),
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/* ------------------------------------------------------------------ */
/* Verified skill scorecard (1200×630, link-preview proportions)       */
/* ------------------------------------------------------------------ */

export interface ScorecardData {
  name: string;
  tierLabel: string;
  tierColor: string;
  elo: number;
  battles: number;
  winRate: number;
  avgScore: number;
  avgDrawdown: number;
  behavior: number;
  verified: boolean;
  market: string;
  url: string;
}

export async function renderScorecard(d: ScorecardData): Promise<HTMLCanvasElement> {
  if (typeof document !== "undefined" && document.fonts?.ready) await document.fonts.ready;
  const { sans, mono } = fonts();
  const w = 1200;
  const h = 630;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not supported");

  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = "rgba(255,255,255,0.035)";
  for (let x = 0; x <= w; x += 50) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, h);
    ctx.stroke();
  }
  for (let y = 0; y <= h; y += 50) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(w, y + 0.5);
    ctx.stroke();
  }

  const mark2 = await drawWordmark(ctx, 64, 94, 34, sans);
  ctx.fillStyle = C.lo;
  ctx.font = `500 22px ${sans}`;
  ctx.fillText(`VERIFIED SKILL SCORECARD · ${d.market.toUpperCase()}`, 64 + mark2 + 24, 90);

  ctx.fillStyle = C.hi;
  ctx.font = `700 64px ${sans}`;
  ctx.fillText(d.name, 64, 200);
  ctx.fillStyle = d.tierColor;
  ctx.font = `600 30px ${sans}`;
  ctx.fillText(`${d.tierLabel}`, 64, 250);
  ctx.fillStyle = C.hi;
  ctx.font = `700 30px ${mono}`;
  const tlw = ctx.measureText(d.tierLabel).width;
  ctx.font = `600 30px ${sans}`;
  const tw = ctx.measureText(d.tierLabel).width;
  ctx.font = `700 30px ${mono}`;
  ctx.fillText(`· ${d.elo} Elo`, 64 + Math.max(tw, tlw) + 14, 250);

  const badge = d.verified ? "VERIFIED" : "IN PROGRESS";
  ctx.font = `700 22px ${mono}`;
  const bw = ctx.measureText(badge).width + 40;
  roundRect(ctx, w - 64 - bw, 58, bw, 46, 23);
  ctx.fillStyle = d.verified ? "rgba(46, 189, 89,0.14)" : "rgba(245,158,11,0.14)";
  ctx.fill();
  ctx.fillStyle = d.verified ? C.profit : C.gold;
  ctx.fillText(badge, w - 64 - bw + 20, 89);

  const cells: [string, string][] = [
    ["BATTLES", `${d.battles}`],
    ["WIN RATE", `${Math.round(d.winRate * 100)}%`],
    ["AVG SCORE", `${d.avgScore}`],
    ["AVG MAX DD", `${d.avgDrawdown.toFixed(2)}%`],
    ["BEHAVIOUR", `${d.behavior}`],
  ];
  const cw = (w - 128 - 4 * 20) / 5;
  cells.forEach(([label, value], i) => {
    const x = 64 + i * (cw + 20);
    const y = 320;
    roundRect(ctx, x, y, cw, 160, 18);
    ctx.fillStyle = C.surface;
    ctx.fill();
    ctx.strokeStyle = C.line;
    ctx.stroke();
    ctx.fillStyle = C.lo;
    ctx.font = `500 18px ${sans}`;
    ctx.fillText(label, x + 22, y + 44);
    ctx.fillStyle = C.hi;
    ctx.font = `700 46px ${mono}`;
    ctx.fillText(value, x + 22, y + 112);
  });

  ctx.fillStyle = C.lo;
  ctx.font = `500 20px ${sans}`;
  ctx.fillText("Scores are recomputed server-side from every fill. Ranked on the Composite Arena Score.", 64, 560);
  ctx.font = `500 20px ${mono}`;
  const uw = ctx.measureText(d.url).width;
  ctx.fillText(d.url, w - 64 - uw, 560);
  return canvas;
}
