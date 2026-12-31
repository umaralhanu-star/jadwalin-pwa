import type { Transition, Variants } from "framer-motion";

/**
 * Unified Jadwalin Motion System (4 core principles):
 * 1. Easing — natural ease-out expo & snappy springs
 * 2. Stagger — rhythmic, capped sequential reveals
 * 3. Press — tactile native-like scale feedback
 * 4. Origin — animations emerge from their trigger point
 */

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
export const EASE_IN = [0.4, 0, 1, 1] as const;
export const EASE_IN_OUT = [0.4, 0, 0.2, 1] as const;

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 34,
  mass: 0.78,
};

export const SPRING_MODAL: Transition = {
  type: "spring",
  stiffness: 400,
  damping: 30,
  mass: 0.82,
};

export const SPRING_POP: Transition = {
  type: "spring",
  stiffness: 540,
  damping: 22,
  mass: 0.65,
};

export const TAB_TRANSITION: Transition = {
  duration: 0.2,
  ease: EASE_OUT,
};

export const PAGE_TRANSITION: Transition = {
  duration: 0.24,
  ease: EASE_OUT,
};

export const TAP_ICON = { scale: 0.91 };
export const TAP_BUTTON = { scale: 0.97 };
export const TAP_CARD = { scale: 0.985 };

export type MotionOrigin =
  | "center"
  | "top"
  | "top-right"
  | "bottom"
  | "bottom-left"
  | "bottom-right";

export const ORIGIN_CLASS: Record<MotionOrigin, string> = {
  center: "origin-center",
  top: "origin-top",
  "top-right": "origin-top-right",
  bottom: "origin-bottom",
  "bottom-left": "origin-bottom-left",
  "bottom-right": "origin-bottom-right",
};

export function getOriginInitial(origin: MotionOrigin) {
  switch (origin) {
    case "top-right":
      return { opacity: 0, scale: 0.9, y: -12, x: 10 };
    case "top":
      return { opacity: 0, scale: 0.96, y: -8 };
    case "bottom":
      return { opacity: 0, scale: 0.95, y: 18 };
    case "bottom-left":
      return { opacity: 0, scale: 0.93, y: 8, x: -6 };
    case "bottom-right":
      return { opacity: 0, scale: 0.93, y: 8, x: 6 };
    default:
      return { opacity: 0, scale: 0.94, y: 10 };
  }
}

export function getOriginExit(origin: MotionOrigin) {
  switch (origin) {
    case "top-right":
      return { opacity: 0, scale: 0.93, y: -8, x: 6 };
    case "top":
      return { opacity: 0, scale: 0.97, y: -6 };
    case "bottom":
      return { opacity: 0, scale: 0.96, y: 12 };
    default:
      return { opacity: 0, scale: 0.96, y: 6 };
  }
}

export function staggerContainer(
  staggerChildren = 0.035,
  delayChildren = 0.02
): Variants {
  return {
    hidden: {},
    show: {
      transition: {
        staggerChildren,
        delayChildren,
      },
    },
  };
}

export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.26,
      ease: EASE_OUT,
    },
  },
};

/** Caps sequential delay so long lists remain crisp and snappy */
export function staggerDelay(index: number, step = 0.032, maxItems = 8): number {
  return Math.min(index, maxItems) * step;
}
