import { PawPrintIcon } from "lucide-react";
import { cn } from "@/lib/cn";

// Decorative paw trail behind the application views and the onboarding.
// Callers position the box and set the color; everything stays out of the
// accessibility tree and pointer events.
const pawSteps = [
  "bottom-0 left-0 rotate-12",
  "bottom-10 left-11 rotate-32",
  "bottom-22 left-6 rotate-12",
  "bottom-32 left-17 rotate-32",
  "bottom-44 left-12 rotate-12",
  "bottom-54 left-23 rotate-32",
];

export function PawTrail({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none h-64 w-32", className)}
    >
      <div className="relative size-full">
        {pawSteps.map((step) => (
          <PawPrintIcon
            key={step}
            fill="currentColor"
            strokeWidth={1}
            className={cn("absolute size-8", step)}
          />
        ))}
      </div>
    </div>
  );
}
