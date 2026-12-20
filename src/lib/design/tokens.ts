/**
 * JS mirror of the CSS design tokens in `app/globals.css`.
 * Canvas-based renderers (lightweight-charts, Recharts) cannot read CSS
 * variables reliably, so they consume these constants instead.
 */
export const colors = {
  canvas: "#080A0F",
  surface: "#0F131C",
  surface2: "#141926",
  surface3: "#1A2030",
  line: "rgba(255,255,255,0.07)",
  lineStrong: "rgba(255,255,255,0.12)",
  hi: "#F3F5F9",
  mid: "#A3ABBD",
  lo: "#6B7386",
  faint: "#474E5E",
  profit: "#10B981",
  profitSoft: "rgba(16,185,129,0.12)",
  loss: "#EF4444",
  lossSoft: "rgba(239,68,68,0.12)",
  gold: "#F59E0B",
  info: "#7C8DB5",
} as const;

export const chartTheme = {
  background: "transparent",
  text: colors.lo,
  grid: "rgba(255,255,255,0.035)",
  crosshair: "rgba(243,245,249,0.25)",
  up: colors.profit,
  down: colors.loss,
  volumeUp: "rgba(16,185,129,0.28)",
  volumeDown: "rgba(239,68,68,0.28)",
  entry: colors.mid,
  stop: colors.loss,
  target: colors.profit,
} as const;
