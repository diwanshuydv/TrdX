import Link from "next/link";
import { cn } from "@/lib/cn";
import { BRAND } from "@/lib/brand";

/** Mark: two crossing candles forming an X, one long (emerald) and one short (crimson). */
export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className={className}>
      <rect x="0.5" y="0.5" width="27" height="27" rx="7.5" fill="#0F131C" stroke="rgba(255,255,255,0.12)" />
      <g transform="rotate(-38 14 14)">
        <line x1="14" y1="4.5" x2="14" y2="23.5" stroke="#10B981" strokeWidth="1.2" strokeLinecap="round" />
        <rect x="11.6" y="8" width="4.8" height="11" rx="1.2" fill="#10B981" />
      </g>
      <g transform="rotate(38 14 14)">
        <line x1="14" y1="5.5" x2="14" y2="22.5" stroke="#EF4444" strokeWidth="1.2" strokeLinecap="round" />
        <rect x="11.6" y="10" width="4.8" height="8" rx="1.2" fill="#EF4444" fillOpacity="0.92" />
      </g>
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label={`${BRAND.name} home`}>
      <LogoMark size={26} />
      <span className="text-[15px] font-semibold tracking-[-0.02em] text-hi">
        Trd<span className="text-mid transition-colors group-hover:text-hi">X</span>
      </span>
    </Link>
  );
}
