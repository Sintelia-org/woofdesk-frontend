"use client";
import { motion } from "motion/react";
import { cn } from "@/lib/cn";

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

// Odometer-style value: every digit is a 0–9 column that rolls to its place.
// Assistive tech reads the formatted value once; MotionConfig skips the
// transform when the user prefers reduced motion.
//
// Every character, digit or not, sits in a box exactly one line tall (`h-lh`)
// and the whole number is top-aligned in its line. Otherwise the clipped digit
// boxes and the plain "$", "." or "h" get different heights and baselines, and
// a value that starts with a digit sits higher than one that starts with "$".
export function RollingNumber({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const characters = Array.from(value);
  return (
    <span className={cn("inline-flex align-top tabular-nums", className)}>
      <span className="sr-only">{value}</span>
      <span aria-hidden="true" className="inline-flex">
        {characters.map((character, index) => {
          // Keyed from the right so units keep their column when the value
          // gains digits, and a changed value rolls from the previous digit.
          const key = characters.length - index;
          if (!/\d/.test(character))
            return (
              <span key={key} className="h-lh whitespace-pre">
                {character}
              </span>
            );
          return (
            <span key={key} className="h-lh overflow-hidden">
              {/* The column holds ten one-line digits, so each step is 10% of
                  its own height. */}
              <motion.span
                className="flex flex-col"
                initial={{ y: "0%" }}
                animate={{ y: `${-Number(character) * 10}%` }}
                transition={{
                  duration: 0.9,
                  ease: [0.16, 1, 0.3, 1],
                  delay: index * 0.04,
                }}
              >
                {DIGITS.map((digit) => (
                  <span key={digit} className="block h-lh">
                    {digit}
                  </span>
                ))}
              </motion.span>
            </span>
          );
        })}
      </span>
    </span>
  );
}
