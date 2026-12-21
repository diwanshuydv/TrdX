import Image from "next/image";
import Link from "next/link";
import { useId } from "react";
import { cn } from "@/lib/cn";
import { BRAND } from "@/lib/brand";

const ARROW =
  "M12.6 35.8C8 40.5 8.2 52.5 19 53C29.5 53.5 40 37 48.8 21.6L43.6 18.2C36.8 31 28.8 47 19.6 48C14 48.6 12.2 42 12.6 35.8ZM38.1 13.6L53.2 7.4L51.4 24.4L47 19.6Z";

/** App icon: three candles with a rising arrow, on the dark tile. Mirrors public/brand/trdx-mark.svg. */
export function LogoMark({ size = 24, className }: { size?: number; className?: string }) {
  const clip = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className={cn("shrink-0", className)}>
      <clipPath id={clip}>
        <rect width="64" height="64" rx="14" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width="64" height="64" fill="#0E1414" />
        <g fill="#F2F4F3">
          <rect x="21.2" y="24.3" width="1.3" height="22" rx="0.6" />
          <rect x="18.8" y="29.1" width="6.2" height="13.4" rx="0.8" />
          <rect x="31.8" y="19.9" width="1.3" height="32" rx="0.6" />
          <rect x="29.5" y="23.3" width="6.1" height="14.1" rx="0.8" />
          <rect x="41.9" y="30.9" width="1.3" height="16.1" rx="0.6" />
          <rect x="39.9" y="31.2" width="5.3" height="12" rx="0.8" />
        </g>
        <path d={ARROW} fill="none" stroke="#0E1414" strokeWidth="2" strokeLinejoin="round" />
        <path d={ARROW} fill="#03C879" />
        <rect x="0.5" y="0.5" width="63" height="63" rx="13.5" fill="none" stroke="rgba(255,255,255,0.1)" />
      </g>
    </svg>
  );
}

/** The TrdX wordmark (green T, white rdX), cut from the brand artwork. */
export function Wordmark({ height = 18, className }: { height?: number; className?: string }) {
  return (
    <Image
      src="/brand/trdx-wordmark.png"
      alt={BRAND.name}
      width={Math.round(height * (842 / 240))}
      height={height}
      preload
      className={cn("select-none", className)}
      draggable={false}
    />
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5", className)} aria-label={`${BRAND.name} home`}>
      <LogoMark size={28} />
      <Wordmark height={17} />
    </Link>
  );
}
