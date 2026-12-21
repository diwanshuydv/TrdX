/**
 * JS mirror of the CSS design tokens in `app/globals.css`.
 * Canvas-based renderers (lightweight-charts, Recharts) cannot read CSS
 * variables reliably, so they consume these constants instead.
 */
export const colors = {
  canvas: "#060918",
  surface: "#0C1122",
  surface2: "#111830",
  surface3: "#172036",
  line: "rgba(255,255,255,0.07)",
  lineStrong: "rgba(255,255,255,0.12)",
  hi: "#F3F6FB",
  mid: "#A4AEC4",
  lo: "#6C7691",
  faint: "#5F6984",
  profit: "#2EBD59",
  profitSoft: "rgba(46, 189, 89,0.12)",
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
  volumeUp: "rgba(46, 189, 89,0.28)",
  volumeDown: "rgba(239,68,68,0.28)",
  entry: colors.mid,
  stop: colors.loss,
  target: colors.profit,
} as const;
