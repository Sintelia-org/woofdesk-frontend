import type { SVGProps } from "react";

import { cn } from "@/lib/cn";

export function LoadingSpinner({
  className,
  ...props
}: SVGProps<SVGSVGElement>) {
  const isLabelled = Boolean(props["aria-label"]);

  return (
    <svg
      aria-hidden={isLabelled ? undefined : true}
      className={cn("text-primary size-6", className)}
      fill="none"
      role={isLabelled ? "status" : undefined}
      stroke="currentColor"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
      {...props}
    >
      <g>
        <circle cx="12" cy="12" r="9.5" strokeLinecap="round">
          <animate
            attributeName="stroke-dasharray"
            calcMode="spline"
            dur="1.5s"
            keySplines="0.42,0,0.58,1;0.42,0,0.58,1;0.42,0,0.58,1"
            keyTimes="0;0.475;0.95;1"
            repeatCount="indefinite"
            values="0 150;42 150;42 150;42 150"
          />
          <animate
            attributeName="stroke-dashoffset"
            calcMode="spline"
            dur="1.5s"
            keySplines="0.42,0,0.58,1;0.42,0,0.58,1;0.42,0,0.58,1"
            keyTimes="0;0.475;0.95;1"
            repeatCount="indefinite"
            values="0;-16;-59;-59"
          />
        </circle>
        <animateTransform
          attributeName="transform"
          dur="2s"
          repeatCount="indefinite"
          type="rotate"
          values="0 12 12;360 12 12"
        />
      </g>
    </svg>
  );
}

export function RouteProgressBar({ label }: { label: string }) {
  return (
    <div
      aria-label={label}
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-0.5"
      role="progressbar"
    >
      <div className="bg-primary animate-route-progress h-full origin-left motion-reduce:animate-none" />
    </div>
  );
}

// Grooming-themed lines that take turns under the status text.
const loadingTips = [
  "Ordenando la agenda del día",
  "Buscando correas y peines",
  "Calentando el agua del baño",
];
const tipDelays = ["0s", "2.5s", "5s"];
const pawSteps = [
  { delay: "0s", offset: "translate-y-1 -rotate-14" },
  { delay: "0.25s", offset: "-translate-y-1 rotate-14" },
  { delay: "0.5s", offset: "translate-y-1 -rotate-14" },
  { delay: "0.75s", offset: "-translate-y-1 rotate-14" },
  { delay: "1s", offset: "translate-y-1 -rotate-14" },
];
const bubbles = [
  { className: "top-10 -left-3 size-5", delay: "0s" },
  { className: "top-4 right-0 size-3.5", delay: "0.8s" },
  { className: "top-16 -right-4 size-4", delay: "1.6s" },
];

// Happy dog in the WoofDesk palette. Every movement is a CSS animation, so
// it runs before hydration and stops for users who prefer reduced motion.
function LoadingDog() {
  return (
    <svg
      viewBox="0 0 120 110"
      aria-hidden="true"
      className="w-40 overflow-visible"
    >
      <path
        d="M86 94 C 98 94, 108 88, 113 76"
        fill="none"
        stroke="var(--color-chart-bar)"
        strokeWidth={8}
        strokeLinecap="round"
        className="animate-tail-wag origin-bottom-left transform-fill motion-reduce:animate-none"
      />
      <path
        d="M30 110 C 30 86, 44 74, 60 74 C 76 74, 90 86, 90 110 Z"
        fill="var(--color-primary)"
      />
      <path
        d="M46 110 C 46 94, 52 86, 60 86 C 68 86, 74 94, 74 110 Z"
        fill="var(--color-base-100)"
      />
      <g className="animate-dog-bob motion-reduce:animate-none">
        <g transform="rotate(16 30 32)">
          <ellipse
            cx={30}
            cy={52}
            rx={11}
            ry={21}
            fill="var(--color-chart-bar)"
            className="animate-ear-flop origin-top transform-fill motion-reduce:animate-none"
          />
        </g>
        <g transform="rotate(-16 90 32)">
          <ellipse
            cx={90}
            cy={52}
            rx={11}
            ry={21}
            fill="var(--color-chart-bar)"
            className="animate-ear-flop origin-top [--flop:-1] transform-fill motion-reduce:animate-none"
          />
        </g>
        <ellipse cx={60} cy={50} rx={31} ry={27} fill="var(--color-primary)" />
        <ellipse
          cx={48}
          cy={36}
          rx={12}
          ry={6}
          fill="var(--color-base-100)"
          opacity={0.2}
          transform="rotate(-20 48 36)"
        />
        <path
          d="M60 24 C 64 32, 65 42, 60 50 C 55 42, 56 32, 60 24 Z"
          fill="var(--color-base-100)"
        />
        <ellipse cx={60} cy={62} rx={18} ry={13} fill="var(--color-base-100)" />
        <ellipse
          cx={40}
          cy={58}
          rx={5}
          ry={3}
          fill="var(--color-chart-bar)"
          opacity={0.35}
        />
        <ellipse
          cx={80}
          cy={58}
          rx={5}
          ry={3}
          fill="var(--color-chart-bar)"
          opacity={0.35}
        />
        {/* Eyes closed with joy */}
        <path
          d="M42 47 Q47 41 52 47 M68 47 Q73 41 78 47"
          fill="none"
          stroke="var(--color-neutral)"
          strokeWidth={2.6}
          strokeLinecap="round"
        />
        <path
          d="M54 55 C 54 51, 66 51, 66 55 C 66 59, 62 61, 60 61 C 58 61, 54 59, 54 55 Z"
          fill="var(--color-neutral)"
        />
        <ellipse
          cx={57}
          cy={54}
          rx={2}
          ry={1}
          fill="var(--color-base-100)"
          opacity={0.7}
        />
        <path
          d="M56.5 65 C 56.5 74, 63.5 74, 63.5 65 Z"
          fill="var(--color-mascot-tongue)"
        />
        <path
          d="M60 61 V64 M53 64 Q56.5 68 60 64 Q63.5 68 67 64"
          fill="none"
          stroke="var(--color-neutral)"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <path
          d="M36 74 Q60 86 84 74"
          fill="none"
          stroke="var(--color-primary-ink)"
          strokeWidth={5}
          strokeLinecap="round"
        />
        <circle cx={60} cy={83} r={3.5} fill="var(--color-secondary)" />
      </g>
    </svg>
  );
}

export function LoadingScreen({
  className,
  label = "Cargando…",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <div
      aria-live="polite"
      className={cn(
        "bg-base-100 fixed inset-0 z-100 flex items-center justify-center px-6",
        className,
      )}
      role="status"
    >
      <div className="flex flex-col items-center text-center">
        <div className="relative">
          <div className="bg-base-200 flex size-44 items-end justify-center overflow-hidden rounded-full">
            <LoadingDog />
          </div>
          {bubbles.map((bubble) => (
            <span
              key={bubble.delay}
              aria-hidden="true"
              className={cn(
                "bubble animate-bubble-rise absolute motion-reduce:hidden",
                bubble.className,
              )}
              style={{ animationDelay: bubble.delay }}
            />
          ))}
        </div>

        <div aria-hidden="true" className="mt-6 flex items-center gap-2.5">
          {pawSteps.map((step) => (
            <span key={step.delay} className={cn("flex", step.offset)}>
              <svg
                viewBox="0 0 24 24"
                className="text-primary animate-paw-step size-5 motion-reduce:animate-none"
                style={{ animationDelay: step.delay }}
              >
                <g fill="currentColor">
                  <ellipse cx={12} cy={15.5} rx={5} ry={4.2} />
                  <ellipse cx={5.4} cy={10} rx={2} ry={2.6} />
                  <ellipse cx={9.3} cy={5.8} rx={2} ry={2.6} />
                  <ellipse cx={14.7} cy={5.8} rx={2} ry={2.6} />
                  <ellipse cx={18.6} cy={10} rx={2} ry={2.6} />
                </g>
              </svg>
            </span>
          ))}
        </div>

        <p className="text-base-content mt-5 text-base font-semibold">
          {label}
        </p>
        <p aria-hidden="true" className="relative mt-1 h-5 w-64">
          {loadingTips.map((tip, index) => (
            <span
              key={tip}
              className={cn(
                "text-base-content/60 animate-loading-tip absolute inset-0 text-sm opacity-0",
                index === 0
                  ? "motion-reduce:animate-none motion-reduce:opacity-100"
                  : "motion-reduce:hidden",
              )}
              style={{ animationDelay: tipDelays[index] }}
            >
              {tip}
            </span>
          ))}
        </p>
      </div>
    </div>
  );
}
