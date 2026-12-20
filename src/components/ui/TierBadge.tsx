import { cn } from "@/lib/cn";
import { tierById, tierFor } from "@/lib/engine/elo";
import type { TierId } from "@/lib/types/domain";

/** Hexagonal rank crest. Grandmaster gets the champagne-gold treatment. */
export function TierCrest({ tier, size = 20, className }: { tier: TierId; size?: number; className?: string }) {
  const t = tierById(tier);
  const gm = tier === "grandmaster";
  const gid = `crest-${tier}`;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={t.color} stopOpacity={gm ? 1 : 0.95} />
          <stop offset="100%" stopColor={t.color} stopOpacity={gm ? 0.65 : 0.45} />
        </linearGradient>
      </defs>
      <path
        d="M12 1.8 21 7v10l-9 5.2L3 17V7z"
        fill={`url(#${gid})`}
        stroke={t.color}
        strokeOpacity={0.9}
        strokeWidth={1}
      />
      <path d="M12 6.2 16.8 9v6L12 17.8 7.2 15V9z" fill="rgba(8,10,15,0.55)" />
      {gm ? (
        <path d="m8.8 13.6.9-3.6 1.5 1.6L12 9.2l.8 2.4 1.5-1.6.9 3.6z" fill={t.color} />
      ) : (
        <circle cx="12" cy="12" r="1.6" fill={t.color} />
      )}
    </svg>
  );
}

export function TierBadge({
  rating,
  tier,
  showRating = true,
  className,
}: {
  rating?: number;
  tier?: TierId;
  showRating?: boolean;
  className?: string;
}) {
  const t = tier ? tierById(tier) : tierFor(rating ?? 0);
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] py-0.5 pr-2.5 pl-1 text-xs",
        className,
      )}
    >
      <TierCrest tier={t.id} size={18} />
      <span className="font-medium" style={{ color: t.color }}>
        {t.label}
      </span>
      {showRating && rating !== undefined && <span className="num text-mid">{Math.round(rating)}</span>}
    </span>
  );
}
