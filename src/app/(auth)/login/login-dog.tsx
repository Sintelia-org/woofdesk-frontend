"use client";
import {
  motion,
  useAnimate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "motion/react";
import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/cn";

/**
 * What the form is doing, so the dog can react: `read` follows the email as
 * it is typed, `hide` covers the eyes for the password, `peek` lowers one paw
 * when the password is visible, `sad` after an error, `happy` while entering.
 */
export type DogMood = "idle" | "read" | "hide" | "peek" | "sad" | "happy";

const spring = { type: "spring", stiffness: 260, damping: 22 } as const;
const pawRest = { x: 0, y: 0, rotate: 0 };
const leftPawPoses: Partial<Record<DogMood, typeof pawRest>> = {
  hide: { x: 6, y: -90, rotate: 16 },
  peek: { x: 6, y: -90, rotate: 16 },
};
const rightPawPoses: Partial<Record<DogMood, typeof pawRest>> = {
  hide: { x: -6, y: -90, rotate: -16 },
  peek: { x: -4, y: -58, rotate: -8 },
};
// Rotation of each ear around its top: positive swings the left ear outward.
function earAngle(mood: DogMood, perked: boolean) {
  if (mood === "sad") return -10;
  return perked || mood === "happy" ? 18 : 0;
}

// Pointer distance (px) at which the dog looks as far as it can.
const GAZE_RANGE = 320;
const clamp = (value: number) => Math.max(-1, Math.min(1, value));

const C = {
  coat: "var(--color-primary)",
  shade: "var(--color-chart-bar)",
  cream: "var(--color-base-100)",
  ink: "var(--color-neutral)",
  brown: "var(--color-primary-ink)",
  sand: "var(--color-secondary)",
  tongue: "var(--color-mascot-tongue)",
};

function Eye({ cx, irisId }: { cx: number; irisId: string }) {
  return (
    <g>
      <circle cx={cx} cy={96} r={9.5} fill={C.ink} />
      <circle cx={cx} cy={97} r={6.6} fill={`url(#${irisId})`} />
      <circle cx={cx} cy={97} r={3.4} fill={C.ink} />
      <circle cx={cx + 3.6} cy={92.6} r={2.9} fill={C.cream} />
      <circle cx={cx - 3.2} cy={100.4} r={1.3} fill={C.cream} opacity={0.8} />
    </g>
  );
}

function Paw({ cx }: { cx: number }) {
  return (
    <>
      <ellipse
        cx={cx}
        cy={186}
        rx={21}
        ry={13.5}
        fill={C.cream}
        stroke={C.sand}
        strokeWidth={1.6}
      />
      {/* Toes */}
      <path
        d={`M${cx - 7} 177 Q${cx - 7} 183 ${cx - 7} 186 M${cx + 7} 177 Q${cx + 7} 183 ${cx + 7} 186`}
        stroke={C.sand}
        strokeWidth={1.8}
        strokeLinecap="round"
        fill="none"
      />
      {/* Fur at the top of the paw */}
      <path
        d={`M${cx - 15} 178 q3 -4 6 -1 M${cx + 9} 177 q3 -3 6 1`}
        stroke={C.sand}
        strokeWidth={1.2}
        strokeLinecap="round"
        fill="none"
        opacity={0.8}
      />
    </>
  );
}

/** Decorative WoofDesk dog for the login form; hidden from assistive tech. */
export function LoginDog({
  mood,
  readProgress = 0,
  className,
}: {
  mood: DogMood;
  /** 0–1: how far along the email field the typed text reaches. */
  readProgress?: number;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  // SVG ids must be unique on the page; useId's colons break url(#…).
  const uid = useId().replace(/:/g, "");
  const ids = {
    head: `${uid}-head`,
    body: `${uid}-body`,
    iris: `${uid}-iris`,
    nose: `${uid}-nose`,
  };
  const svgRef = useRef<SVGSVGElement>(null);
  const followPointer = useRef(true);
  const [hovered, setHovered] = useState(false);
  const [blinking, setBlinking] = useState(false);
  const [booped, setBooped] = useState(false);
  const [headScope, animateHead] = useAnimate<SVGGElement>();

  const gazeX = useMotionValue(0);
  const gazeY = useMotionValue(0);
  const smoothX = useSpring(gazeX, { stiffness: 120, damping: 18, mass: 0.6 });
  const smoothY = useSpring(gazeY, { stiffness: 120, damping: 18, mass: 0.6 });
  const eyeX = useTransform(smoothX, [-1, 1], [-4.5, 4.5]);
  const eyeY = useTransform(smoothY, [-1, 1], [-3.5, 3.5]);
  const noseX = useTransform(smoothX, [-1, 1], [-3, 3]);
  const headX = useTransform(smoothX, [-1, 1], [-4, 4]);
  const headY = useTransform(smoothY, [-1, 1], [-3, 3]);
  const headRotate = useTransform(smoothX, [-1, 1], [-7, 7]);

  // Eyes and head follow the pointer anywhere on the page.
  useEffect(() => {
    if (reduceMotion) return;
    function handlePointer(event: PointerEvent) {
      const svg = svgRef.current;
      if (!svg || !followPointer.current) return;
      const rect = svg.getBoundingClientRect();
      gazeX.set(
        clamp((event.clientX - rect.left - rect.width / 2) / GAZE_RANGE),
      );
      gazeY.set(
        clamp((event.clientY - rect.top - rect.height * 0.45) / GAZE_RANGE),
      );
    }
    window.addEventListener("pointermove", handlePointer, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointer);
  }, [reduceMotion, gazeX, gazeY]);

  // While the email is typed, the dog reads along the field instead.
  useEffect(() => {
    followPointer.current = mood !== "read";
    if (mood === "read") {
      gazeX.set(-0.7 + 1.4 * readProgress);
      gazeY.set(0.9);
    }
  }, [mood, readProgress, gazeX, gazeY]);

  // An occasional blink at a random interval keeps the idle dog alive.
  useEffect(() => {
    if (reduceMotion) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      timer = setTimeout(
        () => {
          setBlinking(true);
          timer = setTimeout(() => {
            setBlinking(false);
            schedule();
          }, 140);
        },
        2800 + Math.random() * 3000,
      );
    }
    schedule();
    return () => clearTimeout(timer);
  }, [reduceMotion]);

  function boop() {
    setBooped(true);
    setTimeout(() => setBooped(false), 1100);
    if (!reduceMotion && headScope.current)
      void animateHead(
        headScope.current,
        { scale: [1, 0.93, 1.05, 1] },
        { duration: 0.45 },
      );
  }

  const ear = earAngle(mood, hovered);
  const sad = mood === "sad";
  const showTongue = mood === "happy" || booped;
  const wagFast = hovered || showTongue;

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 240 200"
      aria-hidden="true"
      className={cn("touch-manipulation select-none", className)}
      onPointerEnter={() => setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={boop}
    >
      <defs>
        <radialGradient id={ids.head} cx="38%" cy="30%" r="78%">
          <stop offset="0%" stopColor={C.coat} />
          <stop offset="70%" stopColor={C.coat} />
          <stop offset="100%" stopColor={C.shade} />
        </radialGradient>
        <linearGradient id={ids.body} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.shade} />
          <stop offset="100%" stopColor={C.coat} />
        </linearGradient>
        <radialGradient id={ids.iris} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor={C.brown} />
          <stop offset="100%" stopColor={C.ink} />
        </radialGradient>
        <linearGradient id={ids.nose} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.brown} />
          <stop offset="55%" stopColor={C.ink} />
        </linearGradient>
      </defs>

      <motion.g
        initial={reduceMotion ? false : { opacity: 0, y: 24 }}
        animate={
          mood === "happy" && !reduceMotion
            ? { opacity: 1, y: [0, -14, 0] }
            : { opacity: 1, y: 0 }
        }
        transition={{
          duration: mood === "happy" ? 0.55 : 0.5,
          ease: "easeOut",
        }}
      >
        {/* Fluffy tail with a cream tip, behind everything */}
        <motion.g
          style={{ transformBox: "fill-box", originX: 0, originY: 1 }}
          animate={reduceMotion ? { rotate: 0 } : { rotate: [-8, 16, -8] }}
          transition={{
            duration: wagFast ? 0.45 : 1.6,
            repeat: reduceMotion ? 0 : Infinity,
            ease: "easeInOut",
          }}
        >
          <path
            d="M176 162 C 198 164, 216 154, 224 132"
            fill="none"
            stroke={C.shade}
            strokeWidth={13}
            strokeLinecap="round"
          />
          <path
            d="M221 140 C 223 137, 224 135, 224 132"
            fill="none"
            stroke={C.cream}
            strokeWidth={10}
            strokeLinecap="round"
          />
        </motion.g>

        {/* Shoulders and chest, cut by the top edge of the form */}
        <path
          d="M58 173 C 58 150, 86 136, 120 136 C 154 136, 182 150, 182 173 Z"
          fill={`url(#${ids.body})`}
        />
        <path
          d="M90 173 C 90 160, 100 150, 108 152 C 112 146, 128 146, 132 152 C 140 150, 150 160, 150 173 Z"
          fill={C.cream}
        />

        <motion.g
          animate={
            sad && !reduceMotion ? { x: [0, -7, 7, -5, 5, 0] } : { x: 0 }
          }
          transition={{ duration: 0.5 }}
        >
          <motion.g
            animate={reduceMotion ? { y: 0 } : { y: [0, -1.5, 0] }}
            transition={{
              duration: 3.4,
              repeat: reduceMotion ? 0 : Infinity,
              ease: "easeInOut",
            }}
          >
            <motion.g
              style={{
                x: headX,
                y: headY,
                rotate: headRotate,
                transformBox: "fill-box",
                originX: 0.5,
                originY: 0.9,
              }}
            >
              <g
                ref={headScope}
                style={{ transformBox: "fill-box", transformOrigin: "50% 60%" }}
              >
                {/* Ears: outer coat and a lighter inner ear */}
                <g transform="rotate(18 64 50)">
                  <motion.g
                    style={{
                      transformBox: "fill-box",
                      originX: 0.5,
                      originY: 0.04,
                    }}
                    animate={{ rotate: ear }}
                    transition={spring}
                  >
                    <path
                      d="M64 50 C 40 52, 36 104, 48 132 C 54 146, 74 146, 80 132 C 92 104, 88 52, 64 50 Z"
                      fill={C.shade}
                    />
                    <path
                      d="M64 62 C 50 66, 50 104, 56 122 C 60 132, 70 132, 72 122 C 78 104, 78 66, 64 62 Z"
                      fill={C.coat}
                      opacity={0.55}
                    />
                  </motion.g>
                </g>
                <g transform="rotate(-18 176 50)">
                  <motion.g
                    style={{
                      transformBox: "fill-box",
                      originX: 0.5,
                      originY: 0.04,
                    }}
                    animate={{ rotate: -ear }}
                    transition={spring}
                  >
                    <path
                      d="M176 50 C 152 52, 148 104, 160 132 C 166 146, 186 146, 192 132 C 204 104, 200 52, 176 50 Z"
                      fill={C.shade}
                    />
                    <path
                      d="M176 62 C 162 66, 162 104, 168 122 C 172 132, 182 132, 184 122 C 190 104, 190 66, 176 62 Z"
                      fill={C.coat}
                      opacity={0.55}
                    />
                  </motion.g>
                </g>

                {/* Head with cheek fluff and a tuft on top */}
                <g fill={`url(#${ids.head})`}>
                  <path d="M106 44 C 106 30, 116 26, 120 36 C 122 24, 136 26, 134 44 Z" />
                  <ellipse cx={120} cy={94} rx={64} ry={56} />
                  <circle cx={62} cy={114} r={12} />
                  <circle cx={68} cy={128} r={10} />
                  <circle cx={178} cy={114} r={12} />
                  <circle cx={172} cy={128} r={10} />
                </g>
                <ellipse
                  cx={96}
                  cy={64}
                  rx={24}
                  ry={12}
                  fill={C.cream}
                  opacity={0.18}
                  transform="rotate(-22 96 64)"
                />
                {/* Forehead blaze */}
                <path
                  d="M120 42 C 129 58, 131 78, 120 94 C 109 78, 111 58, 120 42 Z"
                  fill={C.cream}
                />

                {/* Eye sockets and blush */}
                <ellipse
                  cx={94}
                  cy={97}
                  rx={14}
                  ry={12.5}
                  fill={C.shade}
                  opacity={0.22}
                />
                <ellipse
                  cx={146}
                  cy={97}
                  rx={14}
                  ry={12.5}
                  fill={C.shade}
                  opacity={0.22}
                />
                <ellipse
                  cx={76}
                  cy={120}
                  rx={10}
                  ry={6}
                  fill={C.shade}
                  opacity={0.3}
                />
                <ellipse
                  cx={164}
                  cy={120}
                  rx={10}
                  ry={6}
                  fill={C.shade}
                  opacity={0.3}
                />

                {/* Muzzle, its soft shadow and whisker dots */}
                <path
                  d="M84 124 C 84 104, 102 98, 120 104 C 138 98, 156 104, 156 124 C 156 144, 138 152, 120 152 C 102 152, 84 144, 84 124 Z"
                  fill={C.cream}
                />
                <ellipse
                  cx={120}
                  cy={147}
                  rx={22}
                  ry={4.5}
                  fill={C.sand}
                  opacity={0.35}
                />
                <g fill={C.sand}>
                  <circle cx={100} cy={121} r={1.5} />
                  <circle cx={95} cy={127} r={1.5} />
                  <circle cx={102} cy={129} r={1.5} />
                  <circle cx={140} cy={121} r={1.5} />
                  <circle cx={145} cy={127} r={1.5} />
                  <circle cx={138} cy={129} r={1.5} />
                </g>

                {/* Eyes follow the gaze and blink */}
                <motion.g
                  style={{
                    x: eyeX,
                    y: eyeY,
                    transformBox: "fill-box",
                    originX: 0.5,
                    originY: 0.5,
                  }}
                  animate={{ scaleY: blinking ? 0.1 : 1 }}
                  transition={{ duration: 0.08 }}
                >
                  <Eye cx={94} irisId={ids.iris} />
                  <Eye cx={146} irisId={ids.iris} />
                </motion.g>
                {/* Upper lids */}
                <path
                  d="M83 90 Q94 82 105 90 M135 90 Q146 82 157 90"
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={2}
                  strokeLinecap="round"
                  opacity={0.55}
                />

                {/* Fur brows: relaxed, or tilted up in the middle after an error */}
                <motion.path
                  d="M84 80 Q92 75 101 78"
                  fill="none"
                  stroke={C.brown}
                  strokeWidth={3}
                  strokeLinecap="round"
                  style={{
                    transformBox: "fill-box",
                    originX: 0.5,
                    originY: 0.5,
                  }}
                  animate={{ rotate: sad ? -18 : 0, y: sad ? -2 : 0 }}
                  transition={spring}
                />
                <motion.path
                  d="M139 78 Q148 75 156 80"
                  fill="none"
                  stroke={C.brown}
                  strokeWidth={3}
                  strokeLinecap="round"
                  style={{
                    transformBox: "fill-box",
                    originX: 0.5,
                    originY: 0.5,
                  }}
                  animate={{ rotate: sad ? 18 : 0, y: sad ? -2 : 0 }}
                  transition={spring}
                />

                {/* Nose with a shine and nostrils */}
                <motion.g style={{ x: noseX }}>
                  <path
                    d="M107 108 C 107 101, 133 101, 133 108 C 133 116, 125 121, 120 121 C 115 121, 107 116, 107 108 Z"
                    fill={`url(#${ids.nose})`}
                  />
                  <ellipse
                    cx={114}
                    cy={106}
                    rx={4.5}
                    ry={2.2}
                    fill={C.cream}
                    opacity={0.75}
                  />
                  <path
                    d="M115 113 q2 2 4 1 M125 113 q-2 2 -4 1"
                    stroke={C.brown}
                    strokeWidth={1.4}
                    strokeLinecap="round"
                    fill="none"
                  />
                </motion.g>

                {/* Mouth and tongue */}
                <path
                  d="M120 121 V128"
                  stroke={C.ink}
                  strokeWidth={2.2}
                  strokeLinecap="round"
                />
                <motion.path
                  d="M106 128 Q113 136 120 128 Q127 136 134 128"
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  initial={false}
                  animate={{ opacity: sad ? 0 : 1 }}
                />
                <motion.path
                  d="M110 137 Q120 130 130 137"
                  fill="none"
                  stroke={C.ink}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  initial={false}
                  animate={{ opacity: sad ? 1 : 0 }}
                />
                <motion.g
                  style={{ transformBox: "fill-box", originX: 0.5, originY: 0 }}
                  initial={false}
                  animate={{
                    scaleY: showTongue ? 1 : 0,
                    opacity: showTongue ? 1 : 0,
                  }}
                  transition={spring}
                >
                  <path
                    d="M113 131 C 113 144, 127 144, 127 131 Z"
                    fill={C.tongue}
                  />
                  <path
                    d="M120 132 V139"
                    stroke={C.shade}
                    strokeWidth={1.3}
                    strokeLinecap="round"
                    opacity={0.6}
                  />
                </motion.g>

                {/* Collar with stitching, buckle and a bone-shaped tag */}
                <path
                  d="M72 150 Q120 174 168 150"
                  fill="none"
                  stroke={C.brown}
                  strokeWidth={9}
                  strokeLinecap="round"
                />
                <path
                  d="M76 151 Q120 172 164 151"
                  fill="none"
                  stroke={C.cream}
                  strokeWidth={1.1}
                  strokeDasharray="3 3"
                  opacity={0.55}
                />
                <rect
                  x={84}
                  y={152}
                  width={9}
                  height={10}
                  rx={2}
                  fill="none"
                  stroke={C.sand}
                  strokeWidth={2}
                  transform="rotate(20 88 157)"
                />
                <circle
                  cx={120}
                  cy={163}
                  r={2.6}
                  fill="none"
                  stroke={C.sand}
                  strokeWidth={1.6}
                />
                <g fill={C.sand}>
                  <rect x={112} y={166} width={16} height={7} rx={2} />
                  <circle cx={112} cy={166.5} r={3.2} />
                  <circle cx={112} cy={172.5} r={3.2} />
                  <circle cx={128} cy={166.5} r={3.2} />
                  <circle cx={128} cy={172.5} r={3.2} />
                </g>
              </g>
            </motion.g>
          </motion.g>
        </motion.g>

        {/* Front paws rest on the form and cover the eyes for the password */}
        <motion.g
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
          animate={leftPawPoses[mood] ?? pawRest}
          transition={spring}
        >
          <Paw cx={88} />
        </motion.g>
        <motion.g
          style={{ transformBox: "fill-box", originX: 0.5, originY: 0.5 }}
          animate={rightPawPoses[mood] ?? pawRest}
          transition={spring}
        >
          <Paw cx={152} />
        </motion.g>
      </motion.g>
    </svg>
  );
}
