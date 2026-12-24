// Animation primitives for the login salon: easing curves, keyframe tracks and
// damped springs. Nothing here depends on three.js.

export type Ease = (u: number) => number;

const back = (overshoot: number): Ease => {
  const c3 = overshoot + 1;
  return (u) => 1 + c3 * (u - 1) ** 3 + overshoot * (u - 1) ** 2;
};

export const ease = {
  /** Slow in, slow out: the default for every keyframe. */
  inOut: (u: number) => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2),
  /** Starts fast, settles slowly: reactions, things coming to rest. */
  out: (u: number) => 1 - (1 - u) ** 3,
  /** Starts slowly, ends fast: falling, a lunge about to land. */
  in: (u: number) => u ** 3,
  /** Rises fast and falls slowly, like a jump's way up. */
  up: (u: number) => 1 - (1 - u) ** 2,
  /** Rises slowly and falls fast, like a jump's way down. */
  down: (u: number) => u ** 2,
  /** Settles past the target and back (~10%). */
  outBack: back(1.70158),
  /** A gentler settle (~4%). */
  outSoft: back(0.9),
} satisfies Record<string, Ease>;

/** A keyframe: the value reached at `time`, and how the segment into it eases. */
export type Key = readonly [time: number, value: number, easing?: Ease];

export function sample(keys: readonly Key[], time: number): number {
  if (time <= keys[0][0]) return keys[0][1];
  for (let index = 1; index < keys.length; index += 1) {
    const [end, to, easing = ease.inOut] = keys[index];
    if (time < end) {
      const [start, from] = keys[index - 1];
      return from + (to - from) * easing((time - start) / (end - start));
    }
  }
  return keys[keys.length - 1][1];
}

export type Spring = { value: number; velocity: number };
export const spring = (value = 0): Spring => ({ value, velocity: 0 });

const SUBSTEP = 1 / 240;

/**
 * Advances a damped spring towards `target`. `frequency` is in hertz and
 * `damping` is the damping ratio: below 1 it overshoots, 1 settles without
 * overshooting. `force` adds an external acceleration (inertia from the parent
 * part). Fixed substeps keep stiff springs stable at any frame rate.
 */
export function stepSpring(
  state: Spring,
  target: number,
  frequency: number,
  damping: number,
  dt: number,
  force = 0,
) {
  const omega = 2 * Math.PI * frequency;
  let remaining = dt;
  while (remaining > 1e-6) {
    const h = Math.min(remaining, SUBSTEP);
    state.velocity +=
      (omega * omega * (target - state.value) -
        2 * damping * omega * state.velocity +
        force) *
      h;
    state.value += state.velocity * h;
    remaining -= h;
  }
}

export const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);
export const lerp = (from: number, to: number, amount: number) =>
  from + (to - from) * amount;

/** Smooth, non-repeating drift in [-1, 1] for idle micro-movement. */
export const drift = (time: number, seed: number) =>
  Math.sin(time * 1.31 + seed) * 0.55 +
  Math.sin(time * 2.73 + seed * 1.7) * 0.3 +
  Math.sin(time * 5.17 + seed * 2.3) * 0.15;
