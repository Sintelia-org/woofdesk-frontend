import { TableLoading } from "@/components/table";
import { cn } from "@/lib/cn";
import { BubbleCluster, PawTrail } from "./backdrop";

const gridPageClassName =
  "grid-page flex h-full min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6 lg:p-8";
const scrollPageClassName =
  "flex h-full min-h-0 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8";

type RouteSkeletonConfig = {
  body: "table" | "calendar" | "cards" | "dashboard";
  filters?: number;
  button?: boolean;
  toolbar?: boolean;
  cards?: { count: number; className: string };
};

// One entry per view in src/app/[org]/(general); keep in sync when a view's
// layout changes so the skeleton matches what replaces it. Settings tabs
// (personal, usuarios, horarios, roles, cuenta) are looked up by their own segment.
const routeSkeletons: Record<string, RouteSkeletonConfig> = {
  dashboard: { body: "dashboard", button: true },
  agenda: {
    body: "cards",
    toolbar: true,
    filters: 2,
    cards: { count: 4, className: "xl:grid-cols-2" },
  },
  turnos: { body: "calendar", toolbar: true, filters: 2 },
  mascotas: { body: "table", toolbar: true, filters: 1, button: true },
  clientes: { body: "table", toolbar: true, filters: 1, button: true },
  servicios: {
    body: "cards",
    toolbar: true,
    button: true,
    cards: { count: 6, className: "sm:grid-cols-2 xl:grid-cols-3" },
  },
  razas: { body: "table", toolbar: true },
  personal: { body: "table", toolbar: true, filters: 1, button: true },
  usuarios: { body: "table", toolbar: true, filters: 1, button: true },
  horarios: {
    body: "cards",
    cards: { count: 2, className: "max-w-6xl xl:grid-cols-[3fr_2fr]" },
  },
  roles: {
    body: "cards",
    cards: {
      count: 2,
      className: "lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]",
    },
  },
  cuenta: {
    body: "cards",
    cards: { count: 2, className: "max-w-6xl lg:grid-cols-[2fr_3fr]" },
  },
  ayuda: { body: "cards", cards: { count: 4, className: "lg:grid-cols-2" } },
};
const fallbackSkeleton: RouteSkeletonConfig = {
  body: "cards",
  cards: { count: 4, className: "lg:grid-cols-2" },
};

function Bone({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn("bg-base-300/70 block animate-pulse rounded-md", className)}
    />
  );
}

export function HeaderSkeleton({
  button = false,
  subtitle = false,
}: {
  button?: boolean;
  subtitle?: boolean;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <Bone className="bg-primary/15 size-11 shrink-0 rounded-xl" />
        <div className="flex flex-col gap-2">
          <div className="flex items-end gap-3">
            <Bone className="h-8 w-44 rounded-lg" />
            <Bone className="h-6 w-9 rounded-full" />
          </div>
          {subtitle ? <Bone className="h-3.5 w-52 rounded-full" /> : null}
        </div>
      </div>
      {button ? <Bone className="rounded-field h-8 w-36" /> : null}
    </div>
  );
}

export function ToolbarSkeleton({ filters = 0 }: { filters?: number }) {
  return (
    <div className="border-base-300 bg-base-100 rounded-box flex shrink-0 flex-wrap items-center gap-3 border p-3">
      <Bone className="h-9 w-full sm:max-w-sm" />
      {Array.from({ length: filters }, (_, index) => (
        <Bone key={index} className="h-9 w-40" />
      ))}
    </div>
  );
}

export function CardsSkeleton({
  count,
  className,
}: {
  count: number;
  className?: string;
}) {
  return (
    <div className={cn("grid content-start gap-4", className)}>
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="bg-base-100 border-base-300 rounded-box flex flex-col gap-3 border p-5"
        >
          <Bone className="bg-primary/15 size-9 rounded-xl" />
          <Bone className="h-5 w-2/5" />
          <Bone className="h-3 w-4/5 rounded-full" />
          <Bone className="h-3 w-3/5 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ count }: { count: number }) {
  return (
    <div className="flex flex-col">
      {Array.from({ length: count }, (_, index) => (
        <div
          key={index}
          className="border-base-300 flex items-center gap-3 border-b py-3 last:border-b-0"
        >
          <Bone className="h-12 w-11 shrink-0 rounded-lg" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Bone className="h-3.5 w-32 rounded-full" />
            <Bone className="h-4 w-24 rounded-full" />
          </div>
          <Bone className="rounded-field size-9 shrink-0" />
          <Bone className="rounded-field h-9 w-28 shrink-0" />
        </div>
      ))}
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div
            key={index}
            className="bg-base-100 border-base-300 rounded-box flex flex-col gap-3 border p-4.5"
          >
            <div className="flex items-center justify-between">
              <Bone className="h-3.5 w-28 rounded-full" />
              <Bone className="rounded-field size-9" />
            </div>
            <Bone className="h-9 w-28" />
            <Bone className="h-3.5 w-36 rounded-full" />
          </div>
        ))}
      </div>
      <div className="bg-base-100 border-base-300 rounded-box flex flex-col gap-3.5 border p-4.5 xl:max-w-1/2">
        <Bone className="h-6 w-44" />
        <ListSkeleton count={4} />
      </div>
      <ChartSkeleton />
    </>
  );
}

export function ChartSkeleton() {
  return (
    <div className="bg-base-100 border-base-300 rounded-box flex h-96 flex-col gap-4 border p-5">
      <Bone className="h-6 w-56" />
      <Bone className="min-h-0 w-full flex-1" />
    </div>
  );
}

function TabsSkeleton() {
  return (
    <div className="flex shrink-0 gap-3 pt-1 pb-3">
      {Array.from({ length: 4 }, (_, index) => (
        <Bone key={index} className="rounded-box h-15 w-full max-w-64" />
      ))}
    </div>
  );
}

function routeSkeletonFor(pathname: string) {
  // Authenticated paths are /{org}/{view}/... and /{org}/configuracion/{tab}.
  const [, , view = "", tab = ""] = pathname.split("/");
  const isSettings = view === "configuracion";
  const config =
    routeSkeletons[isSettings ? tab : view] ??
    (isSettings ? routeSkeletons.cuenta : undefined) ??
    fallbackSkeleton;
  return {
    config,
    isSettings,
    scrolls: config.body === "dashboard" || !config.toolbar,
  };
}

export function RouteSkeleton({ pathname }: { pathname: string }) {
  const { config, isSettings, scrolls } = routeSkeletonFor(pathname);
  return (
    <div
      role="status"
      aria-busy="true"
      className={scrolls ? scrollPageClassName : gridPageClassName}
    >
      <PawTrail className="text-secondary/25 absolute bottom-6 left-6 -z-10" />
      <BubbleCluster className="absolute top-4 right-6 -z-10" />
      <span className="sr-only">Cargando vista…</span>
      <HeaderSkeleton
        button={!isSettings && config.button}
        subtitle={isSettings || config.body === "dashboard"}
      />
      {isSettings ? <TabsSkeleton /> : null}
      <ContentSkeleton config={config} />
    </div>
  );
}

/** A settings tab's content while the layout's header and tabs stay put. */
export function SettingsTabSkeleton({ pathname }: { pathname: string }) {
  const { config, scrolls } = routeSkeletonFor(pathname);
  return (
    <div
      role="status"
      aria-busy="true"
      className={cn(
        "flex h-full min-h-0 min-w-0 flex-col",
        scrolls ? "gap-5 overflow-y-auto" : "gap-4 overflow-hidden",
      )}
    >
      <span className="sr-only">Cargando sección…</span>
      <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <Bone className="h-7 w-40 rounded-lg" />
          <Bone className="h-3.5 w-72 max-w-full rounded-full" />
        </div>
        {config.button ? <Bone className="rounded-field h-8 w-36" /> : null}
      </div>
      <ContentSkeleton config={config} />
    </div>
  );
}

function ContentSkeleton({ config }: { config: RouteSkeletonConfig }) {
  return (
    <>
      {config.toolbar ? <ToolbarSkeleton filters={config.filters} /> : null}
      {config.body === "dashboard" ? (
        <DashboardSkeleton />
      ) : config.body === "table" ? (
        <div className="min-h-0 min-w-0 flex-1 overflow-hidden">
          <TableLoading />
        </div>
      ) : config.body === "calendar" ? (
        <Bone className="rounded-box min-h-0 flex-1" />
      ) : (
        <CardsSkeleton
          count={config.cards?.count ?? 4}
          className={cn(
            config.toolbar && "min-h-0 flex-1 overflow-hidden",
            config.cards?.className,
          )}
        />
      )}
    </>
  );
}
