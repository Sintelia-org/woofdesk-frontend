"use client";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from "motion/react";
import { useEffect, type ReactNode } from "react";
import { cn } from "@/lib/cn";

type Kind = "bone" | "paw" | "ball" | "comb" | "brush" | "heart" | "bubble";

// Each drawing uses a 48×48 box and theme colors only.
const drawings: Record<Kind, ReactNode> = {
  bone: (
    <g>
      <g fill="var(--color-base-300)">
        <rect x={10} y={20} width={28} height={8} rx={4} />
        <circle cx={10} cy={19} r={6} />
        <circle cx={10} cy={29} r={6} />
        <circle cx={38} cy={19} r={6} />
        <circle cx={38} cy={29} r={6} />
      </g>
      <path
        d="M14 22 H34 M7 17 a3 3 0 0 1 4 -2"
        stroke="var(--color-base-100)"
        strokeWidth={1.8}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  ),
  paw: (
    <g fill="var(--color-secondary)" opacity={0.55}>
      <ellipse cx={24} cy={31} rx={10} ry={8.5} />
      <ellipse cx={11} cy={20} rx={4} ry={5.2} />
      <ellipse cx={19} cy={12} rx={4} ry={5.2} />
      <ellipse cx={29} cy={12} rx={4} ry={5.2} />
      <ellipse cx={37} cy={20} rx={4} ry={5.2} />
    </g>
  ),
  ball: (
    <g>
      <circle
        cx={24}
        cy={24}
        r={18}
        fill="var(--color-accent)"
        opacity={0.75}
      />
      <path
        d="M9 15 C 18 20, 18 28, 9 33 M39 15 C 30 20, 30 28, 39 33"
        stroke="var(--color-base-100)"
        strokeWidth={2.4}
        strokeLinecap="round"
        fill="none"
      />
      <ellipse
        cx={18}
        cy={14}
        rx={5}
        ry={2.6}
        fill="var(--color-base-100)"
        opacity={0.5}
        transform="rotate(-30 18 14)"
      />
    </g>
  ),
  comb: (
    <g>
      <rect
        x={6}
        y={14}
        width={36}
        height={9}
        rx={3}
        fill="var(--color-secondary)"
        opacity={0.7}
      />
      <path
        d="M10 23 V35 M15 23 V35 M20 23 V35 M25 23 V35 M30 23 V35 M35 23 V35 M39 23 V32"
        stroke="var(--color-secondary)"
        strokeWidth={2.2}
        strokeLinecap="round"
        opacity={0.7}
      />
    </g>
  ),
  brush: (
    <g>
      <rect
        x={21}
        y={26}
        width={6}
        height={18}
        rx={3}
        fill="var(--color-chart-scheduled)"
      />
      <rect
        x={8}
        y={6}
        width={32}
        height={22}
        rx={10}
        fill="var(--color-primary)"
        opacity={0.35}
      />
      <g fill="var(--color-primary-ink)" opacity={0.45}>
        {[14, 20, 26, 32].map((x) =>
          [12, 17, 22].map((y) => (
            <circle key={`${x}-${y}`} cx={x + 1} cy={y} r={1.2} />
          )),
        )}
      </g>
    </g>
  ),
  heart: (
    <path
      d="M24 40 C 10 30, 6 22, 10 15 C 14 9, 21 10, 24 16 C 27 10, 34 9, 38 15 C 42 22, 38 30, 24 40 Z"
      fill="var(--color-primary)"
      opacity={0.3}
    />
  ),
  bubble: (
    <g>
      <circle
        cx={24}
        cy={24}
        r={20}
        fill="var(--color-base-100)"
        stroke="var(--color-primary)"
        strokeOpacity={0.3}
        strokeWidth={1.6}
      />
      <path
        d="M13 18 a12 12 0 0 1 9 -7"
        stroke="var(--color-primary)"
        strokeOpacity={0.35}
        strokeWidth={2}
        strokeLinecap="round"
        fill="none"
      />
    </g>
  ),
};

// Placed around the headline and the form (percent of the viewport). Depth
// sets how much each one drifts with the pointer; `wide` hides it on phones.
const decorations: {
  kind: Kind;
  left: number;
  top: number;
  size: number;
  rotate: number;
  depth: number;
  wide?: boolean;
}[] = [
  { kind: "bone", left: 4, top: 13, size: 64, rotate: -20, depth: 0.6 },
  {
    kind: "paw",
    left: 15,
    top: 5,
    size: 30,
    rotate: 15,
    depth: 0.3,
    wide: true,
  },
  {
    kind: "heart",
    left: 24,
    top: 19,
    size: 22,
    rotate: 12,
    depth: 0.3,
    wide: true,
  },
  { kind: "ball", left: 45, top: 7, size: 46, rotate: 0, depth: 0.8 },
  {
    kind: "bubble",
    left: 50,
    top: 23,
    size: 22,
    rotate: 0,
    depth: 0.4,
    wide: true,
  },
  {
    kind: "bubble",
    left: 47,
    top: 33,
    size: 14,
    rotate: 0,
    depth: 0.2,
    wide: true,
  },
  {
    kind: "comb",
    left: 2,
    top: 47,
    size: 70,
    rotate: 70,
    depth: 0.5,
    wide: true,
  },
  {
    kind: "brush",
    left: 48,
    top: 54,
    size: 58,
    rotate: -35,
    depth: 0.6,
    wide: true,
  },
  {
    kind: "heart",
    left: 51,
    top: 74,
    size: 20,
    rotate: -10,
    depth: 0.3,
    wide: true,
  },
  { kind: "paw", left: 9, top: 76, size: 34, rotate: -25, depth: 0.4 },
  {
    kind: "bone",
    left: 30,
    top: 88,
    size: 52,
    rotate: 12,
    depth: 0.7,
    wide: true,
  },
  {
    kind: "paw",
    left: 66,
    top: 94,
    size: 26,
    rotate: -10,
    depth: 0.4,
    wide: true,
  },
  { kind: "paw", left: 93, top: 7, size: 30, rotate: 30, depth: 0.5 },
  {
    kind: "ball",
    left: 95,
    top: 42,
    size: 36,
    rotate: 0,
    depth: 0.7,
    wide: true,
  },
  { kind: "bone", left: 92, top: 81, size: 58, rotate: 35, depth: 0.5 },
  {
    kind: "bubble",
    left: 88,
    top: 93,
    size: 28,
    rotate: 0,
    depth: 0.3,
    wide: true,
  },
];

// Pixels the nearest decoration drifts at the edge of the screen.
const PARALLAX = 18;

function Decoration({
  item,
  pointerX,
  pointerY,
}: {
  item: (typeof decorations)[number];
  pointerX: MotionValue<number>;
  pointerY: MotionValue<number>;
}) {
  // Opposite to the pointer, so nearer things seem to move more.
  const x = useTransform(pointerX, (value) => -value * PARALLAX * item.depth);
  const y = useTransform(pointerY, (value) => -value * PARALLAX * item.depth);
  return (
    <motion.div
      className={cn("absolute -translate-1/2", item.wide && "hidden md:block")}
      style={{
        left: `${item.left}%`,
        top: `${item.top}%`,
        width: item.size,
        height: item.size,
        x,
        y,
      }}
    >
      <svg
        viewBox="0 0 48 48"
        className="size-full"
        style={{ rotate: `${item.rotate}deg` }}
      >
        {drawings[item.kind]}
      </svg>
    </motion.div>
  );
}

/** Grooming-themed drawings behind the login; decorative only. */
export function LoginBackdrop() {
  const reduceMotion = useReducedMotion();
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const pointerX = useSpring(rawX, { stiffness: 60, damping: 20 });
  const pointerY = useSpring(rawY, { stiffness: 60, damping: 20 });

  useEffect(() => {
    if (reduceMotion) return;
    function handlePointer(event: PointerEvent) {
      rawX.set((event.clientX / window.innerWidth) * 2 - 1);
      rawY.set((event.clientY / window.innerHeight) * 2 - 1);
    }
    window.addEventListener("pointermove", handlePointer, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointer);
  }, [reduceMotion, rawX, rawY]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {decorations.map((item) => (
        <Decoration
          key={`${item.kind}-${item.left}-${item.top}`}
          item={item}
          pointerX={pointerX}
          pointerY={pointerY}
        />
      ))}
    </div>
  );
}
