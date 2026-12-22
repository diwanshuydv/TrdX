"use client";

import { Eye, EyeOff } from "lucide-react";
import { motion } from "motion/react";
import { forwardRef, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring } from "@/lib/design/motion";

export const inputClasses =
  "h-11 w-full rounded-lg border border-line bg-white/[0.04] px-3.5 text-sm text-hi placeholder:text-faint outline-none transition-[border-color,background-color] duration-150 hover:border-line-strong focus:border-white/30 focus:bg-white/[0.06] aria-[invalid=true]:border-loss/60 disabled:opacity-50";

export interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: string;
  error?: string | null;
  hint?: ReactNode;
  /** Element shown at the right end of the label row, such as a "Forgot?" link. */
  aside?: ReactNode;
  /** Fixed text shown inside the input before the value, such as "trdx.app/u/". */
  prefix?: string;
}

export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, error, hint, aside, prefix, className, type = "text", id, ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const [reveal, setReveal] = useState(false);
  const isPassword = type === "password";
  const describedBy = error ? `${inputId}-err` : hint ? `${inputId}-hint` : undefined;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={inputId} className="text-[13px] font-medium text-mid">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative flex items-center">
        {prefix && (
          <span className="pointer-events-none absolute left-3.5 text-sm text-lo select-none">{prefix}</span>
        )}
        <input
          ref={ref}
          id={inputId}
          type={isPassword && reveal ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(inputClasses, isPassword && "pr-11")}
          style={prefix ? { paddingLeft: `calc(0.875rem + ${prefix.length}ch)` } : undefined}
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setReveal((v) => !v)}
            aria-label={reveal ? "Hide password" : "Show password"}
            aria-pressed={reveal}
            className="absolute right-1.5 inline-flex size-8 items-center justify-center rounded-md text-lo hover:text-hi"
          >
            {reveal ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        )}
      </div>
      {error ? (
        <p id={`${inputId}-err`} role="alert" className="text-xs text-loss">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-lo">
          {hint}
        </p>
      ) : null}
    </div>
  );
});

/** Four-segment password strength bar. */
export function StrengthMeter({ score }: { score: number }) {
  const labels = ["Too short", "Weak", "Fair", "Good", "Strong"];
  const tone = score <= 1 ? "bg-loss" : score === 2 ? "bg-gold" : "bg-profit";
  return (
    <div className="flex items-center gap-3" aria-live="polite">
      <div className="flex flex-1 gap-1">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={cn("h-1 flex-1 rounded-full transition-colors", i < score ? tone : "bg-white/[0.08]")} />
        ))}
      </div>
      <span className="w-16 text-right text-[11px] text-lo">{labels[score]}</span>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn(
        "relative inline-flex h-6 w-10 shrink-0 items-center rounded-full border transition-colors duration-200 disabled:opacity-40",
        checked ? "border-transparent bg-profit" : "border-line-strong bg-white/[0.06]",
      )}
    >
      <motion.span
        layout
        transition={spring}
        className={cn(
          "absolute size-[18px] rounded-full bg-white shadow-[0_1px_2px_rgba(0,0,0,0.35)]",
          checked ? "right-[3px]" : "left-[3px]",
        )}
      />
    </button>
  );
}
