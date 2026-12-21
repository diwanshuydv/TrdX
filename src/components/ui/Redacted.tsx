import { cn } from "@/lib/cn";

/**
 * The redaction bar: TrdX's signature for information that stays hidden
 * until the final bell (ticker, date, pack). Reads like a blacked-out line
 * on a document, not a loading skeleton.
 */
export function Redacted({ label, width = 56, className }: { label: string; width?: number; className?: string }) {
  return (
    <span
      role="img"
      aria-label={`${label} hidden`}
      title={`${label} hidden until the final bell`}
      className={cn("inline-block h-[0.72em] translate-y-[0.06em] rounded-[2px] bg-hi/[0.18] align-baseline", className)}
      style={{ width }}
    />
  );
}
