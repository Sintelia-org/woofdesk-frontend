import {
  CalendarDaysIcon,
  CalendarSearchIcon,
  HistoryIcon,
  type LucideIcon,
} from "lucide-react";
import { useId, type ReactNode } from "react";
import { ErrorState } from "@/components/error";
import { ListSkeleton } from "@/components/skeletons";
import { cn } from "@/lib/cn";

// Header wash and icon chip of each tone; the chip ends in the deeper shade so
// its light icon stays readable.
const panelTones = {
  primary: {
    header: "from-primary/30 border-primary/40",
    chip: "from-primary to-chart-bar",
  },
  warning: {
    header: "from-secondary/40 border-secondary/60",
    chip: "from-secondary to-warning",
  },
  success: {
    header: "from-accent/45 border-accent/70",
    chip: "from-accent to-success",
  },
} as const;

const dayPanels = {
  pending: { title: "Para resolver", Icon: HistoryIcon, tone: "warning" },
  free: {
    title: "¿Cuándo hay lugar?",
    Icon: CalendarSearchIcon,
    tone: "success",
  },
  upcoming: {
    title: "Próximos turnos",
    Icon: CalendarDaysIcon,
    tone: "primary",
  },
} satisfies Record<
  string,
  { title: string; Icon: LucideIcon; tone: keyof typeof panelTones }
>;

export type PanelKind = keyof typeof dayPanels;

/** Frame shared by the dashboard's panels: a tinted header, then the body. */
export function Panel({
  kind,
  subtitle,
  aside,
  className,
  children,
}: {
  kind: PanelKind;
  subtitle?: ReactNode;
  aside?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const id = useId();
  const { title, Icon, tone } = dayPanels[kind];
  return (
    <section
      aria-labelledby={id}
      className={cn(
        "bg-base-100 border-base-300 rounded-box flex flex-col overflow-hidden border",
        className,
      )}
    >
      <div
        className={cn(
          "to-base-100 flex flex-wrap items-center justify-between gap-3 border-b bg-linear-120 to-75% px-4.5 py-4",
          panelTones[tone].header,
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          <span
            aria-hidden="true"
            className={cn(
              "text-neutral-content flex size-10 shrink-0 items-center justify-center rounded-xl bg-linear-135 shadow-sm",
              panelTones[tone].chip,
            )}
          >
            <Icon className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id={id} className="text-lg font-bold">
              {title}
            </h2>
            {subtitle ? (
              <p className="text-base-content/75 mt-0.5 text-xs">{subtitle}</p>
            ) : null}
          </div>
        </div>
        {aside}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 p-4.5">{children}</div>
    </section>
  );
}

/** A short notice inside a panel: what happens first, then the detail. */
export function PanelNote({
  Icon,
  title,
  children,
}: {
  Icon: LucideIcon;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="bg-base-200/60 rounded-field flex flex-1 items-center gap-3 self-stretch px-3.5 py-3">
      <span
        aria-hidden="true"
        className="bg-secondary/40 text-neutral flex size-9 shrink-0 items-center justify-center rounded-full"
      >
        <Icon className="size-4.5" />
      </span>
      <div className="min-w-0">
        <p className="text-sm font-bold">{title}</p>
        {children ? (
          <p className="text-base-content/70 mt-0.5 text-xs">{children}</p>
        ) : null}
      </div>
    </div>
  );
}

/** A panel whose data is still loading or failed to load. */
export function PanelPlaceholder({
  kind,
  error,
  retry,
  rows = 3,
  className,
}: {
  kind: PanelKind;
  error: unknown;
  retry: () => void;
  rows?: number;
  className?: string;
}) {
  return (
    <Panel kind={kind} className={className}>
      {error ? (
        <ErrorState error={error} retry={retry} className="p-5" />
      ) : (
        <ListSkeleton count={rows} />
      )}
    </Panel>
  );
}
