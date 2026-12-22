import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const alt = `${BRAND.name}: ten-minute trading battles on hidden market history`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const BARS = [150, 190, 170, 230, 210, 260, 300, 250, 200, 170, 220, 280, 330, 370, 350, 410];

/** Link preview for WhatsApp, X and LinkedIn. Drawn once at build time. */
export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#060918", color: "#fff", padding: 72, justifyContent: "space-between" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 600 }}>
          <div style={{ display: "flex", fontSize: 40 }}>{BRAND.name}</div>
          <div style={{ display: "flex", fontSize: 68, lineHeight: 1.1 }}>Ten-minute trading battles on hidden market history</div>
          <div style={{ display: "flex", fontSize: 28, color: "#A4AEC4" }}>Virtual capital. No deposits.</div>
        </div>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
          {BARS.map((h, i) => (
            <div key={i} style={{ display: "flex", width: 16, height: h, borderRadius: 3, background: i === 0 || h >= BARS[i - 1] ? "#2EBD59" : "#E5484D" }} />
          ))}
        </div>
      </div>
    ),
    size,
  );
}
