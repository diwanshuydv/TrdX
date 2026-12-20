import type { Transition, Variants } from "motion/react";

export const spring: Transition = { type: "spring", stiffness: 500, damping: 35, mass: 0.6 };
export const softSpring: Transition = { type: "spring", stiffness: 260, damping: 30 };
export const fade: Transition = { duration: 0.18, ease: [0.22, 1, 0.36, 1] };
export const easeOut = [0.22, 1, 0.36, 1] as const;

export const fadeUp: Variants = {
  hidden: { opacity: 0, y: 14 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: easeOut } },
};

export const stagger = (delayChildren = 0, staggerChildren = 0.06): Variants => ({
  hidden: {},
  show: { transition: { delayChildren, staggerChildren } },
});

export const tap = { scale: 0.97 } as const;
