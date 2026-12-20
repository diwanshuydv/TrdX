"use client";

import Link from "next/link";
import { motion, type HTMLMotionProps } from "motion/react";
import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { spring, tap } from "@/lib/design/motion";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "profit" | "loss" | "gold" | "outline";
export type ButtonSize = "xs" | "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap font-medium transition-[background-color,border-color,color,box-shadow,opacity] duration-150 disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-2";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-hi text-canvas hover:bg-white shadow-[inset_0_-1px_0_rgba(0,0,0,0.12),0_1px_2px_rgba(0,0,0,0.4)]",
  secondary: "bg-surface-2 text-hi border border-line hover:bg-surface-3 hover:border-line-strong shadow-card",
  outline: "bg-transparent text-hi border border-line-strong hover:bg-white/[0.04]",
  ghost: "bg-transparent text-mid hover:text-hi hover:bg-white/[0.04]",
  profit:
    "bg-profit text-[#04140E] hover:bg-[#13c98d] shadow-[inset_0_1px_0_rgba(255,255,255,0.2),0_1px_2px_rgba(0,0,0,0.4)]",
  loss: "bg-loss text-white hover:bg-[#f25555] shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_1px_2px_rgba(0,0,0,0.4)]",
  gold: "bg-gold text-[#1A1205] hover:bg-[#f7ab2a] shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_1px_2px_rgba(0,0,0,0.4)]",
};

const sizes: Record<ButtonSize, string> = {
  xs: "h-7 rounded-md px-2.5 text-xs",
  sm: "h-8 rounded-md px-3 text-[13px]",
  md: "h-10 rounded-lg px-4 text-sm",
  lg: "h-12 rounded-xl px-6 text-[15px]",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", className, type = "button", children, ...props },
  ref,
) {
  return (
    <motion.button
      ref={ref}
      type={type}
      whileTap={props.disabled ? undefined : tap}
      transition={spring}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {children}
    </motion.button>
  );
});

const MotionLink = motion.create(Link);

export interface ButtonLinkProps extends Omit<ComponentProps<typeof MotionLink>, "className" | "children"> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children?: ReactNode;
}

export function ButtonLink({ variant = "primary", size = "md", className, children, ...props }: ButtonLinkProps) {
  return (
    <MotionLink whileTap={tap} transition={spring} className={buttonClasses(variant, size, className)} {...props}>
      {children}
    </MotionLink>
  );
}
