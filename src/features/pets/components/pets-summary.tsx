"use client";
import { useQuery } from "@tanstack/react-query";
import { SizeSummarySkeleton } from "@/components/skeletons";
import { getPetsSummary } from "@/features/pets/requests";
import { sizeLabels } from "@/features/pets/schemas";
import { useSession } from "@/features/session/session.client";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";

// Darker as the dog grows, so the segments differ in lightness and not only in
// hue; unknown sizes are hatched.
const sizeSegments = [
  { key: "SMALL", label: sizeLabels.SMALL, className: "bg-secondary" },
  { key: "MEDIUM", label: sizeLabels.MEDIUM, className: "bg-primary" },
  { key: "LARGE", label: sizeLabels.LARGE, className: "bg-primary-ink" },
  { key: "GIANT", label: sizeLabels.GIANT, className: "bg-neutral" },
  {
    key: "UNKNOWN",
    label: "Sin informar",
    className: "closed-hatch ring-base-300 ring-1 ring-inset",
  },
] as const;

const percent = new Intl.NumberFormat("es-AR", {
  style: "percent",
  maximumFractionDigits: 0,
});

/** Shared by the summary and the state filter's counts. */
export function usePetsSummary() {
  const orgId = useSession().data?.orgId;
  return useQuery<Awaited<ReturnType<typeof getPetsSummary>>, ServerError>({
    queryKey: ["pets", orgId, "summary"],
    queryFn: getPetsSummary,
    enabled: Boolean(orgId),
    retry: false,
    refetchOnWindowFocus: false,
  });
}

/** Active and total pets, and the active ones split by size. */
export function PetsSummary() {
  const summaryQuery = usePetsSummary();

  if (summaryQuery.isPending) return <SizeSummarySkeleton />;
  if (summaryQuery.isError)
    return (
      <p role="alert" className="text-base-content/70 text-sm">
        No se pudo cargar el resumen de mascotas.{" "}
        {getErrorMessage(summaryQuery.error)}
      </p>
    );

  const { active, inactive, activeBySize } = summaryQuery.data;
  const counted = sizeSegments.reduce(
    (sum, size) => sum + activeBySize[size.key],
    0,
  );
  const segments = sizeSegments.filter((size) => activeBySize[size.key] > 0);
  return (
    <section
      aria-label="Resumen de mascotas"
      className="border-base-300 bg-base-100 rounded-box flex flex-wrap items-center gap-x-8 gap-y-4 border px-5 py-4.5"
    >
      <div className="border-base-300 flex flex-col gap-0.5 pr-8 sm:border-r">
        <span className="text-3xl leading-tight font-bold tabular-nums">
          {active}
        </span>
        <span className="text-base-content/70 text-sm">
          activas de <span className="tabular-nums">{active + inactive}</span>{" "}
          registradas
        </span>
      </div>
      <div className="flex min-w-64 flex-1 flex-col gap-3">
        <h2 className="text-sm font-semibold">Por tamaño</h2>
        {counted ? (
          <div
            role="img"
            aria-label={`Mascotas activas por tamaño: ${segments
              .map((size) => `${size.label} ${activeBySize[size.key]}`)
              .join(", ")}`}
            className="flex h-3.5 gap-0.75"
          >
            {segments.map((size) => (
              <span
                key={size.key}
                className={cn(
                  "min-w-1 first:rounded-l-full last:rounded-r-full",
                  size.className,
                )}
                // Each segment's share of the bar is data, not a design value.
                style={{ flexGrow: activeBySize[size.key], flexBasis: 0 }}
              />
            ))}
          </div>
        ) : (
          <p className="text-base-content/70 text-sm">
            Todavía no hay mascotas activas.
          </p>
        )}
        <ul className="text-base-content/70 flex flex-wrap gap-x-5.5 gap-y-2 text-sm">
          {sizeSegments.map((size) => (
            <li key={size.key} className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className={cn("size-2.5 rounded-sm", size.className)}
              />
              {size.label}
              <strong className="text-base-content tabular-nums">
                {activeBySize[size.key]}
              </strong>
              {counted ? (
                <span className="tabular-nums">
                  {percent.format(activeBySize[size.key] / counted)}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
