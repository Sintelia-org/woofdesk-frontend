"use client";
import { MousePointerClickIcon } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import type { Salon, SalonMood, SalonPalette } from "./salon-3d";

export type { SalonMood };

// One grooming appointment, told in four scenes. Each hint names what the
// pointer does in that scene.
const steps = [
  {
    label: "Juego",
    caption: "Antes de entrar",
    hint: "Hacé clic y salta de alegría.",
  },
  {
    label: "Baño",
    caption: "Shampoo y espuma",
    hint: "Pasá el mouse por las burbujas para reventarlas; hacé clic y se sacude la espuma.",
  },
  {
    label: "Secado",
    caption: "Secador y cepillo",
    hint: "Hacé clic y se sacude de la cabeza a la cola.",
  },
  {
    label: "Espejo",
    caption: "Listo para volver",
    hint: "Hacé clic y le guiña al espejo.",
  },
] as const;

const paletteTokens: Record<keyof SalonPalette, string> = {
  neutral: "--color-neutral",
  ink: "--color-primary-ink",
  primary: "--color-primary",
  secondary: "--color-secondary",
  base: "--color-base-100",
  accent: "--color-accent",
  tongue: "--color-mascot-tongue",
};

function readPalette(): SalonPalette {
  const style = getComputedStyle(document.documentElement);
  // Letting a canvas parse each token supports any CSS color syntax.
  const probe = document.createElement("canvas").getContext("2d");
  const read = (token: string): [number, number, number] => {
    if (!probe) return [0, 0, 0];
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = style.getPropertyValue(token).trim() || "#000";
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  };
  return Object.fromEntries(
    Object.entries(paletteTokens).map(([name, token]) => [name, read(token)]),
  ) as SalonPalette;
}

/**
 * A grooming appointment in four dithered 3D scenes (play, bath, drying,
 * mirror) acted out by a golden retriever. The engine owns the clock and
 * reports scene changes and progress; the pointer holds the current scene.
 * The canvas is decorative; the timeline and hint carry the same information
 * for assistive technology.
 */
export function DitherSalon({
  mood,
  className,
}: {
  mood: SalonMood;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const salonRef = useRef<Salon | null>(null);
  // Progress changes every frame: it is written to the active pill directly
  // instead of going through React state.
  const progressRef = useRef<HTMLSpanElement>(null);
  const latest = useRef({ step: 0, mood, hold: false });
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState(false);
  const reducedMotion = useReducedMotion() ?? false;

  // three.js loads in its own chunk, after the form is already usable.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    let cancelled = false;
    void import("./salon-3d")
      .then(({ createSalon }) => {
        if (cancelled) return;
        const salon = createSalon(canvas, readPalette(), {
          step: latest.current.step,
          reducedMotion: () => reduce.matches,
          onStep: setStep,
          onProgress: (fraction) => {
            if (progressRef.current)
              progressRef.current.style.scale = `${fraction} 1`;
          },
        });
        salon.setMood(latest.current.mood);
        salon.setHold(latest.current.hold);
        salonRef.current = salon;
      })
      // Without WebGL the panel keeps its plain background.
      .catch(() => setFailed(true));
    return () => {
      cancelled = true;
      salonRef.current?.dispose();
      salonRef.current = null;
    };
  }, []);

  useEffect(() => {
    latest.current.step = step;
    salonRef.current?.goTo(step);
  }, [step]);
  useEffect(() => {
    latest.current.mood = mood;
    salonRef.current?.setMood(mood);
  }, [mood]);

  const holdScene = (hold: boolean) => {
    latest.current.hold = hold;
    salonRef.current?.setHold(hold);
  };

  return (
    <section
      aria-label="Un turno en la peluquería"
      className={cn("bg-neutral relative overflow-hidden", className)}
      onPointerEnter={() => holdScene(true)}
      onPointerLeave={() => holdScene(false)}
    >
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={cn(
          "absolute inset-0 size-full cursor-pointer [image-rendering:pixelated]",
          failed && "hidden",
        )}
      />
      <div className="from-neutral via-neutral/70 pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t to-transparent px-5 pt-16 pb-5 sm:px-8 sm:pb-7">
        <p
          aria-live="polite"
          className="text-neutral-content/85 mb-4 flex items-center gap-2 text-sm max-sm:sr-only"
        >
          <MousePointerClickIcon
            aria-hidden="true"
            className="text-primary size-4 shrink-0"
          />
          {steps[step].hint}
        </p>
        <ol className="pointer-events-auto grid grid-cols-4 gap-2 sm:gap-3">
          {steps.map((item, index) => {
            const active = index === step;
            return (
              <li key={item.label}>
                <button
                  type="button"
                  aria-current={active ? "step" : undefined}
                  onClick={() => setStep(index)}
                  className="group flex w-full cursor-pointer flex-col gap-2 rounded-sm pt-1 text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                  {/* Steps already behind stay filled, like the finished part
                      of the appointment; the current one fills as it plays. */}
                  <span className="bg-neutral-content/15 group-hover:bg-neutral-content/25 relative h-1 w-full overflow-hidden rounded-full transition-colors">
                    {index < step || (active && reducedMotion) ? (
                      <span className="bg-primary absolute inset-0" />
                    ) : active ? (
                      <span
                        ref={progressRef}
                        className="bg-primary absolute inset-0 origin-left scale-x-0"
                      />
                    ) : null}
                  </span>
                  <span
                    className={cn(
                      "text-sm font-semibold transition-colors",
                      active
                        ? "text-neutral-content"
                        : "text-neutral-content/55 group-hover:text-neutral-content/85",
                    )}
                  >
                    {item.label}
                  </span>
                  <span
                    className={cn(
                      "-mt-1.5 hidden text-xs sm:block",
                      active ? "text-secondary" : "text-neutral-content/40",
                    )}
                  >
                    {item.caption}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
