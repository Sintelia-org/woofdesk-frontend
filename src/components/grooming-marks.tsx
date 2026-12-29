import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PawPrintIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// Supporting texts with the salon's own marks ("Almanaque y huellas"): dates
// as almanac leaves, counts as paw prints and a sleeping dog where there is
// nothing to show. The marks are decorative; the text beside them says it all.

/** A date as a tear-off almanac leaf, like the logo. */
export function CalendarLeaf({ date }: { date: Date }) {
  return (
    <span
      aria-hidden="true"
      className="border-neutral text-neutral flex w-11 shrink-0 flex-col overflow-hidden rounded-lg border-2 bg-white text-center"
    >
      <span className="bg-primary border-neutral border-b-2 text-xs leading-4 font-bold">
        {format(date, "MMM", { locale: es }).replace(".", "")}
      </span>
      <span className="text-xl leading-7 font-bold tracking-tight tabular-nums">
        {format(date, "d")}
      </span>
    </span>
  );
}

// More prints than these stop being countable at a glance.
const MAX_PAWS = 10;

/** Progress of a small total, one paw per unit; a meter for larger ones. */
export function PawCount({ done, total }: { done: number; total: number }) {
  if (!total) return null;
  if (total > MAX_PAWS)
    return (
      <span aria-hidden="true" className="w-16 shrink-0">
        <progress className="share-meter" value={done} max={total} />
      </span>
    );
  return (
    <span aria-hidden="true" className="text-primary-ink flex flex-wrap gap-1">
      {Array.from({ length: total }, (_, index) => (
        <PawPrintIcon
          key={index}
          fill={index < done ? "currentColor" : "none"}
          strokeWidth={index < done ? 1 : 2}
          className="size-4"
        />
      ))}
    </span>
  );
}

/** Stands in for a value nobody filled in, so it does not read as a real one. */
export function Unset({ children = "Falta cargar" }: { children?: ReactNode }) {
  return (
    <span className="text-base-content/70 inline-flex items-center gap-1.5 font-normal">
      <PawPrintIcon
        aria-hidden="true"
        className="text-primary-ink size-3.5 shrink-0"
      />
      {children}
    </span>
  );
}

function SleepingDog() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 104 58"
      className="h-auto w-26 shrink-0"
    >
      <ellipse cx="52" cy="48" rx="50" ry="9" className="fill-primary" />
      <ellipse cx="52" cy="45" rx="43" ry="7" className="fill-base-100/40" />
      <path
        d="M84 33c9-1 12 6 7 10"
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        className="stroke-secondary"
      />
      <path
        d="M22 43c-3-18 12-27 30-27 20 0 34 10 33 24 0 4-3 5-7 5H29c-4 0-6 0-7-2z"
        className="fill-secondary"
      />
      <ellipse cx="29" cy="34" rx="16" ry="12.5" className="fill-secondary" />
      <ellipse cx="29" cy="34" rx="16" ry="12.5" className="fill-base-100/30" />
      <path
        d="M33 22c9-1 14 6 12 17-1 4-7 4-9 0-2-5-4-10-3-17z"
        className="fill-warning-ink"
      />
      <path
        d="M19 34q3 3 6 0"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        className="stroke-neutral"
      />
      <ellipse cx="13.5" cy="37" rx="3" ry="2.3" className="fill-neutral" />
    </svg>
  );
}

/** A whole area with nothing to show: what is empty and what to do about it. */
export function RestingState({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-4 text-center",
        className,
      )}
    >
      <SleepingDog />
      <div>
        <p className="text-lg font-bold tracking-tight text-balance">{title}</p>
        {children ? (
          <p className="text-base-content/70 mt-1 text-sm text-balance">
            {children}
          </p>
        ) : null}
      </div>
      {action}
    </div>
  );
}
