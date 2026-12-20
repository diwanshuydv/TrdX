import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Kbd({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return (
    <kbd
      className={cn(
        "num inline-flex h-5 min-w-5 items-center justify-center rounded border border-line-strong bg-surface-2 px-1 text-[10px] font-medium text-mid shadow-[inset_0_-1px_0_rgba(0,0,0,0.4)]",
        className,
      )}
      {...props}
    />
  );
}

export function Stat({
  label,
  value,
  hint,
  className,
  valueClassName,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  className?: string;
  valueClassName?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-lo">{label}</span>
      <span className={cn("num text-lg font-medium text-hi", valueClassName)}>{value}</span>
      {hint && <span className="text-xs text-lo">{hint}</span>}
    </div>
  );
}

export function Tooltip({ content, children, className }: { content: ReactNode; children: ReactNode; className?: string }) {
  return (
    <span className={cn("group/tt relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className="pointer-events-none absolute bottom-full left-1/2 z-50 mb-2 w-max max-w-64 -translate-x-1/2 translate-y-1 rounded-md border border-line-strong bg-surface-3 px-2.5 py-1.5 text-xs leading-snug text-mid opacity-0 shadow-pop transition-all duration-150 group-hover/tt:translate-y-0 group-hover/tt:opacity-100 group-focus-within/tt:translate-y-0 group-focus-within/tt:opacity-100"
      >
        {content}
      </span>
    </span>
  );
}

export function Section({
  id,
  eyebrow,
  title,
  sub,
  children,
  className,
  align = "left",
}: {
  id?: string;
  eyebrow?: ReactNode;
  title?: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <section id={id} className={cn("relative mx-auto w-full max-w-7xl scroll-mt-20 px-5 sm:px-8", className)}>
      {(eyebrow || title || sub) && (
        <header className={cn("mb-10 flex max-w-2xl flex-col gap-3", align === "center" && "mx-auto items-center text-center")}>
          {eyebrow && <span className="text-xs font-medium uppercase tracking-[0.14em] text-lo">{eyebrow}</span>}
          {title && (
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] text-hi sm:text-[40px] sm:leading-[1.1]">
              {title}
            </h2>
          )}
          {sub && <p className="text-balance text-[15px] leading-relaxed text-mid">{sub}</p>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div aria-hidden className={cn("h-px w-full bg-line", className)} />;
}
