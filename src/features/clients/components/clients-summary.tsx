"use client";
import { useQuery } from "@tanstack/react-query";
import { FiguresSkeleton } from "@/components/skeletons";
import { getClientCounts } from "@/features/clients/requests";
import { useSession } from "@/features/session/session.client";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";

function SummaryFigure({
  value,
  label,
  dotClassName,
}: {
  value: number;
  label: string;
  dotClassName?: string;
}) {
  return (
    <div className="border-base-300 flex flex-col gap-0.5 pr-7 not-first:border-l not-first:pl-7">
      <span className="text-2xl leading-tight font-bold tabular-nums">
        {value}
      </span>
      <span className="text-base-content/70 flex items-center gap-1.5 text-sm">
        {dotClassName ? (
          <span
            aria-hidden="true"
            className={cn("size-2 rounded-full", dotClassName)}
          />
        ) : null}
        {label}
      </span>
    </div>
  );
}

/** Total, active and inactive clients, whatever the table's filters. */
export function ClientsSummary() {
  const orgId = useSession().data?.orgId;
  const countsQuery = useQuery<
    Awaited<ReturnType<typeof getClientCounts>>,
    ServerError
  >({
    queryKey: ["clients", orgId, "counts"],
    queryFn: getClientCounts,
    enabled: Boolean(orgId),
    retry: false,
    refetchOnWindowFocus: false,
  });

  if (countsQuery.isPending) return <FiguresSkeleton />;
  if (countsQuery.isError)
    return (
      <p role="alert" className="text-base-content/70 text-sm">
        No se pudieron cargar los totales de clientes.{" "}
        {getErrorMessage(countsQuery.error)}
      </p>
    );

  const { active, inactive } = countsQuery.data;
  return (
    <section
      aria-label="Resumen de clientes"
      className="flex flex-wrap items-center gap-y-3"
    >
      <SummaryFigure value={active + inactive} label="clientes en total" />
      <SummaryFigure value={active} label="activos" dotClassName="bg-success" />
      <SummaryFigure
        value={inactive}
        label="inactivos"
        dotClassName="bg-secondary"
      />
    </section>
  );
}
