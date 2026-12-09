import { ScissorsIcon, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

// Shared pieces of the read-only detail modals (pet record, appointment).
// They keep one look: a tagged title, chips, icon facts and notes.

/** Modal title led by a dog tag: the record's icon on a hanging tag. */
export function DetailTitle({
  Icon,
  children,
}: {
  Icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <span className="flex items-center gap-3">
      <span
        aria-hidden="true"
        className="bg-neutral text-primary relative flex size-11 shrink-0 items-center justify-center rounded-xl"
      >
        <span className="border-secondary absolute -top-1 left-1/2 size-2.5 -translate-x-1/2 rounded-full border-2" />
        <Icon className="size-5" />
      </span>
      <span className="min-w-0">{children}</span>
    </span>
  );
}

// Full class names per tone so Tailwind can detect them statically.
const chipTones = {
  default: "bg-base-200 [&>svg]:text-primary-ink",
  success: "bg-success/15 text-success font-semibold",
  error: "bg-error/10 text-error font-semibold",
  warning: "bg-warning/15 [&>svg]:text-warning font-semibold",
  accent: "bg-accent text-accent-content font-semibold",
  muted: "bg-neutral/10 text-base-content/60 font-semibold",
} as const;

export function DetailChip({
  Icon,
  label,
  tone = "default",
  children,
}: {
  Icon: LucideIcon;
  label?: string;
  tone?: keyof typeof chipTones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs",
        chipTones[tone],
      )}
    >
      <Icon aria-hidden="true" className="size-3.5 shrink-0" />
      {label ? (
        <span className="text-primary-ink font-semibold">{label}</span>
      ) : null}
      {children}
    </span>
  );
}

/** One labelled value with its icon; render inside a `<dl>`. */
export function DetailFact({
  Icon,
  label,
  tone = "default",
  className,
  children,
}: {
  Icon: LucideIcon;
  label: string;
  tone?: "default" | "warning";
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-xl border p-3",
        tone === "warning"
          ? "border-warning/40 bg-warning/10"
          : "border-base-300 bg-base-200/50",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-lg",
          tone === "warning"
            ? "bg-warning/20 text-warning"
            : "bg-primary/15 text-primary-ink",
        )}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-primary-ink text-[11px] font-semibold">{label}</dt>
        <dd className="text-base-content text-sm font-semibold">{children}</dd>
      </div>
    </div>
  );
}

/** Services as dark chips, the same as on the appointment cards. */
export function DetailServices({ services }: { services: string[] }) {
  return (
    <ul aria-label="Servicios" className="flex flex-wrap gap-1.5">
      {services.map((service) => (
        <li
          key={service}
          className="bg-neutral text-neutral-content flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs"
        >
          <ScissorsIcon aria-hidden="true" className="text-secondary size-3" />
          {service}
        </li>
      ))}
    </ul>
  );
}

export function DetailNote({
  Icon,
  title,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="bg-secondary/15 rounded-xl p-4">
      <h3 className="text-primary-ink mb-1.5 flex items-center gap-2 text-sm font-semibold">
        <Icon aria-hidden="true" className="size-4" />
        {title}
      </h3>
      <p className="text-base-content/75 text-sm whitespace-pre-wrap">
        {children}
      </p>
    </section>
  );
}
