"use client";
import { useQueries, useQuery } from "@tanstack/react-query";
import {
  addDays,
  addMinutes,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  startOfMonth,
} from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowRightIcon,
  BellIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  ClockIcon,
  EyeIcon,
  LayoutDashboardIcon,
  PawPrintIcon,
  RefreshCwIcon,
  ScissorsIcon,
  ShoppingBagIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import {
  AppearArticle,
  AppearGroup,
  AppearItem,
  AppearList,
} from "@/components/appear";
import { DetailChip, DetailServices, DetailTitle } from "@/components/detail";
import { ErrorState } from "@/components/error";
import { GeneralHeader } from "@/components/header";
import { NavigationLink as Link } from "@/components/layout/route-navigation";
import { Modal } from "@/components/modal";
import { CreateAppointmentModal } from "@/components/modals/appointments";
import { MonthlyDatePicker } from "@/components/date";
import { ChartSkeleton, ListSkeleton } from "@/components/skeletons";
import { calendarDay } from "@/features/appointments/calendar";
import { getAppointments } from "@/features/appointments/requests";
import type { AppointmentSummary } from "@/features/appointments/schemas";
import { getPet } from "@/features/pets/requests";
import { useSession } from "@/features/session/session.client";
import type { OnboardingStatus } from "@/features/session/session.common";
import { localDate } from "@/features/shared/format";
import { cn } from "@/lib/cn";
import type { ServerError } from "@/lib/types";
import type { DailyIncome } from "./daily-income-chart";
import { dashboardExampleData } from "./example-data";
import { capitalize, wholeMoney } from "./format";
import { RollingNumber } from "./rolling-number";

// Recharts is only needed by this chart; load it in its own chunk.
const DailyIncomeChart = dynamic(
  () =>
    import("./daily-income-chart").then((module) => module.DailyIncomeChart),
  { loading: () => <ChartSkeleton /> },
);

const UPCOMING_LIMIT = 4;
const UPCOMING_DAYS = 30;
const hoursFormat = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

const metricTones = {
  primary: "bg-primary/15 text-primary",
  success: "bg-success/15 text-success",
  warning: "bg-secondary/25 text-warning",
  info: "bg-info/15 text-info",
} as const;

function MetricCard({
  label,
  value,
  detail,
  Icon,
  tone,
  loading,
}: {
  label: string;
  value: string;
  detail: ReactNode;
  Icon: LucideIcon;
  tone: keyof typeof metricTones;
  loading: boolean;
}) {
  return (
    <AppearArticle className="bg-base-100 border-base-300 rounded-box flex flex-col gap-3 border p-4.5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-base-content/70 text-sm font-medium">{label}</p>
        <span
          className={cn(
            "rounded-field flex size-9 shrink-0 items-center justify-center",
            metricTones[tone],
          )}
        >
          <Icon aria-hidden="true" className="size-4.5" />
        </span>
      </div>
      {loading ? (
        <>
          <span className="bg-base-300 block h-9 w-28 animate-pulse rounded-md" />
          <span className="bg-base-300/70 block h-3.5 w-36 animate-pulse rounded-full" />
        </>
      ) : (
        <>
          <p className="text-3xl font-bold tracking-tight">
            <RollingNumber value={value} />
          </p>
          <p className="text-base-content/70 [&_strong]:text-base-content text-xs">
            {detail}
          </p>
        </>
      )}
    </AppearArticle>
  );
}

const stateLabels: Record<AppointmentSummary["state"], string> = {
  SCHEDULED: "Agendado",
  COMPLETED: "Completado",
};

function relativeDay(start: Date, now: Date) {
  if (isSameDay(start, now)) return "Hoy";
  if (isSameDay(start, addDays(now, 1))) return "Mañana";
  return capitalize(format(start, "EEEE", { locale: es }));
}

function StateBadge({ state }: { state: AppointmentSummary["state"] }) {
  return (
    <span className="bg-info/15 text-info-ink shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold">
      {stateLabels[state]}
    </span>
  );
}

function MaintenanceMark() {
  return (
    <span className="bg-accent text-accent-content flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold">
      <RefreshCwIcon aria-hidden="true" className="size-2.5" />
      Mantenimiento
    </span>
  );
}

/** The admin's pending setup steps, with a way back to the onboarding. */
function OnboardingReminder({
  orgId,
  steps,
}: {
  orgId: number;
  steps: OnboardingStatus["steps"];
}) {
  const pending = steps.filter((step) => !step.done);
  if (!pending.length) return null;
  return (
    <AppearItem className="bg-neutral text-neutral-content rounded-box flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-start gap-3.5">
        <span
          aria-hidden="true"
          className="bg-primary text-neutral flex size-10 shrink-0 items-center justify-center rounded-xl"
        >
          <PawPrintIcon className="size-5" />
        </span>
        <div className="min-w-0">
          <p className="font-semibold">
            {pending.length === 1
              ? "Te falta un paso para dejar lista tu peluquería"
              : `Te faltan ${pending.length} pasos para dejar lista tu peluquería`}
          </p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {steps.map((step) => (
              <li
                key={step.key}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs",
                  step.done
                    ? "bg-neutral-content/10 text-neutral-content/60 line-through"
                    : "bg-neutral-content/15 font-semibold",
                )}
              >
                {step.name}
                {step.done ? <span className="sr-only"> (hecho)</span> : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <Link
        href={`/${orgId}/onboarding`}
        className="bg-primary text-neutral hover:bg-primary/90 flex min-h-11 shrink-0 items-center justify-center rounded-md px-5 text-sm font-bold transition-colors"
      >
        Seguir configurando
      </Link>
    </AppearItem>
  );
}

/** Quick look at one upcoming appointment; the full card opens in a modal. */
function UpcomingAppointmentRow({
  appointment,
  now,
  onDetails,
}: {
  appointment: AppointmentSummary;
  now: Date;
  onDetails: () => void;
}) {
  const start = new Date(appointment.datetime);
  const isToday = isSameDay(start, now);
  return (
    <AppearArticle className="border-base-300 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-2.5 border-b py-3 last:border-b-0 @md:grid-cols-[auto_minmax(0,1fr)_auto]">
      {/* Calendar sheet with the rings of the WoofDesk logo */}
      <div
        aria-hidden="true"
        className={cn(
          "relative flex w-11 shrink-0 flex-col items-center rounded-lg pt-2 pb-1",
          isToday
            ? "bg-primary text-primary-content"
            : "bg-neutral text-neutral-content",
        )}
      >
        <span
          className={cn(
            "absolute -top-0.5 left-2.5 h-2.5 w-1 rounded-full",
            isToday ? "bg-neutral" : "bg-primary",
          )}
        />
        <span
          className={cn(
            "absolute -top-0.5 right-2.5 h-2.5 w-1 rounded-full",
            isToday ? "bg-neutral" : "bg-primary",
          )}
        />
        <span className="text-lg leading-none font-bold tabular-nums">
          {format(start, "d")}
        </span>
        <span
          className={cn(
            "text-[11px] font-semibold capitalize",
            isToday ? "text-neutral" : "text-secondary",
          )}
        >
          {format(start, "MMM", { locale: es }).replace(".", "")}
        </span>
      </div>

      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          <span className="flex items-center gap-1 font-bold tabular-nums">
            <ClockIcon
              aria-hidden="true"
              className="text-primary-ink size-3.5"
            />
            {format(start, "HH:mm")}
          </span>
          <span className="text-base-content/70 text-xs whitespace-nowrap">
            {relativeDay(start, now)}
          </span>
          <StateBadge state={appointment.state} />
        </p>
        <p className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
          <PawPrintIcon
            aria-hidden="true"
            className="text-primary size-3.5 shrink-0"
          />
          <span className="min-w-0 font-semibold break-words">
            {appointment.petName}
          </span>
          {appointment.maintenance ? <MaintenanceMark /> : null}
        </p>
      </div>

      <div className="col-span-full flex items-center justify-end gap-1.5 @md:col-span-1">
        {/* No reminder endpoint exists yet, so the action stays disabled. */}
        <button
          type="button"
          aria-disabled="true"
          aria-label={`Enviar recordatorio a ${appointment.clientName} (próximamente)`}
          title="Enviar recordatorio · Próximamente"
          className="border-base-300 text-base-content/45 rounded-field flex size-9 cursor-not-allowed items-center justify-center border"
        >
          <BellIcon aria-hidden="true" className="size-4" />
        </button>
        <button
          type="button"
          onClick={onDetails}
          className="bg-neutral text-neutral-content hover:bg-neutral/85 rounded-field flex h-9 items-center gap-1.5 px-3 text-xs font-semibold transition-colors"
        >
          <EyeIcon aria-hidden="true" className="text-primary size-4" />
          <span className="sr-only"> del turno de {appointment.petName}</span>
        </button>
      </div>
    </AppearArticle>
  );
}

function UpcomingAppointmentModal({
  appointment,
  breed,
  now,
  onClose,
}: {
  appointment: AppointmentSummary;
  breed?: string | null;
  now: Date;
  onClose: () => void;
}) {
  const start = new Date(appointment.datetime);
  const end = addMinutes(
    start,
    dashboardExampleData.appointmentDurationMinutes,
  );
  const isToday = isSameDay(start, now);
  const shortDay = format(start, "EEE d MMM", { locale: es });
  const dayLabel = isToday
    ? `Hoy, ${shortDay}`
    : isSameDay(start, addDays(now, 1))
      ? `Mañana, ${shortDay}`
      : capitalize(shortDay);

  return (
    <Modal
      isOpen
      onClose={onClose}
      className="max-w-md"
      title={
        <DetailTitle Icon={ScissorsIcon}>
          Turno de {appointment.petName}
        </DetailTitle>
      }
      description={`Detalle del turno de ${appointment.petName}, ${dayLabel}`}
      footer={
        // No reminder endpoint exists yet, so the action stays disabled.
        <button
          type="button"
          disabled
          className="bg-neutral text-neutral-content flex h-11 w-full cursor-not-allowed items-center justify-center gap-2 rounded-sm text-[13px] font-semibold opacity-60"
        >
          <BellIcon aria-hidden="true" className="size-4" />
          Enviar recordatorio
          <span className="bg-neutral-content/15 rounded-full px-2 py-0.5 text-[10px] font-semibold">
            Próximamente
          </span>
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <DetailChip Icon={CalendarDaysIcon}>
            <span className={cn(isToday && "text-primary-ink font-semibold")}>
              {dayLabel}
            </span>
          </DetailChip>
          <DetailChip Icon={CalendarClockIcon} tone="warning">
            {stateLabels[appointment.state]}
          </DetailChip>
          {appointment.maintenance ? (
            <DetailChip Icon={RefreshCwIcon} tone="accent">
              Mantenimiento
            </DetailChip>
          ) : null}
        </div>

        <div className="bg-base-200 rounded-field flex items-center justify-between gap-2.5 px-3 py-2.5">
          <div>
            <p className="text-base-content/70 text-xs">Entrada</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">
              {format(start, "HH:mm")}
            </p>
          </div>
          <ArrowRightIcon
            aria-hidden="true"
            className="text-base-content/50 size-4 shrink-0"
          />
          <div className="text-right">
            <p className="text-base-content/70 text-xs">Salida</p>
            <p className="mt-0.5 text-xl font-semibold tabular-nums">
              {format(end, "HH:mm")}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <span className="bg-secondary/25 text-base-content/70 flex size-10 shrink-0 items-center justify-center rounded-full">
            <PawPrintIcon aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-base font-bold">
              {appointment.petName}
            </p>
            <p className="text-base-content/70 mt-0.5 truncate text-xs">
              {breed ? `${breed}, de ` : ""}
              {appointment.clientName}
            </p>
          </div>
        </div>

        <DetailServices services={appointment.services} />

        <div className="border-base-300 flex items-baseline justify-between border-t pt-3.5">
          <span className="text-base-content/70 text-xs">Precio</span>
          <span className="text-xl font-bold tabular-nums">
            {wholeMoney(appointment.netPrice)}
          </span>
        </div>
      </div>
    </Modal>
  );
}

export function DashboardPage() {
  const session = useSession();
  const orgId = session.data?.orgId;
  const canWrite =
    session.data?.role === "ADMIN" || session.data?.role === "RECEPTIONIST";
  const now = new Date();
  const today = localDate(now);
  // The picked day sets the month of every total and the day shown in the
  // chart; clicking a bar picks that day back.
  const [selectedDate, setSelectedDate] = useState(today);
  const month = selectedDate.slice(0, 7);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<number>();

  const monthStart = new Date(month + "-01T12:00:00");
  const monthEnd = endOfMonth(monthStart);
  // API boundaries are organization-local; padding covers device/organization
  // timezone differences and results are filtered by device-local day.
  const monthRange = {
    from: calendarDay(addDays(monthStart, -2)),
    to: calendarDay(addDays(monthEnd, 2)),
  };
  const upcomingRange = {
    from: calendarDay(addDays(now, -1)),
    to: calendarDay(addDays(now, UPCOMING_DAYS)),
  };

  const monthQuery = useQuery<
    Awaited<ReturnType<typeof getAppointments>>,
    ServerError
  >({
    queryKey: [
      "appointments",
      orgId,
      "dashboard-month",
      monthRange.from,
      monthRange.to,
    ],
    queryFn: () => getAppointments(monthRange),
    enabled: !!orgId,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const upcomingQuery = useQuery<
    Awaited<ReturnType<typeof getAppointments>>,
    ServerError
  >({
    queryKey: [
      "appointments",
      orgId,
      "dashboard-upcoming",
      upcomingRange.from,
      upcomingRange.to,
    ],
    queryFn: () => getAppointments({ ...upcomingRange, state: "SCHEDULED" }),
    enabled: !!orgId,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const upcoming = (upcomingQuery.data ?? [])
    .filter((item) => new Date(item.datetime) >= now)
    .sort(
      (left, right) =>
        new Date(left.datetime).getTime() - new Date(right.datetime).getTime(),
    )
    .slice(0, UPCOMING_LIMIT);
  const detailIndex = upcoming.findIndex((item) => item.id === detailId);
  // Breed is not part of the appointment summary; reuse the pet detail query.
  const petQueries = useQueries({
    queries: upcoming.map((item) => ({
      queryKey: ["pets", orgId, "detail", item.petId],
      queryFn: () => getPet(item.petId),
      enabled: !!orgId,
      retry: false,
      refetchOnWindowFocus: false,
    })),
  });

  const monthRecords = (monthQuery.data ?? []).filter((item) =>
    localDate(new Date(item.datetime)).startsWith(month),
  );
  const completed = monthRecords.filter((item) => item.state === "COMPLETED");
  const scheduledCount = monthRecords.length - completed.length;
  const servicesIncome = completed.reduce(
    (sum, item) => sum + item.netPrice,
    0,
  );
  const workDays = new Set(
    completed.map((item) => localDate(new Date(item.datetime))),
  ).size;
  const recordsByDay = new Map<string, AppointmentSummary[]>();
  for (const item of monthRecords) {
    const date = localDate(new Date(item.datetime));
    recordsByDay.set(date, [...(recordsByDay.get(date) ?? []), item]);
  }
  const daily: DailyIncome[] = eachDayOfInterval({
    start: startOfMonth(monthStart),
    end: monthEnd,
  }).map((day) => {
    const date = calendarDay(day);
    const items = recordsByDay.get(date) ?? [];
    const done = items.filter((item) => item.state === "COMPLETED");
    return {
      date,
      day: day.getDate(),
      income: done.reduce((sum, item) => sum + item.netPrice, 0),
      completed: done.length,
      scheduled: items.length - done.length,
      isToday: date === today,
    };
  });
  const selectedIndex = Math.max(
    daily.findIndex((item) => item.date === selectedDate),
    0,
  );
  const monthLabel = capitalize(
    format(monthStart, "LLLL yyyy", { locale: es }),
  );
  const { monthlySales, monthlySalesCount, monthlyWorkedHours } =
    dashboardExampleData;

  return (
    <AppearGroup className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8">
      <GeneralHeader
        title="Resumen"
        Svg={LayoutDashboardIcon}
        subtitle={capitalize(
          format(now, "EEEE d 'de' MMMM 'de' yyyy", { locale: es }),
        )}
        actions={
          <MonthlyDatePicker
            className="w-64"
            value={selectedDate}
            onChange={setSelectedDate}
          />
        }
        button={
          canWrite
            ? { text: "Nuevo turno", onClick: () => setIsCreateModalOpen(true) }
            : undefined
        }
      />

      {session.data?.onboarding ? (
        <OnboardingReminder
          orgId={session.data.orgId}
          steps={session.data.onboarding.steps}
        />
      ) : null}

      <section
        aria-label="Totales del mes"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {monthQuery.isError ? (
          <ErrorState
            className="sm:col-span-2 xl:col-span-4"
            error={monthQuery.error}
            retry={() => {
              void monthQuery.refetch();
            }}
          />
        ) : (
          <>
            <MetricCard
              label="Turnos del mes"
              value={String(completed.length)}
              detail={
                <>
                  completados y <strong>{scheduledCount}</strong> programados
                </>
              }
              Icon={ScissorsIcon}
              tone="primary"
              loading={monthQuery.isPending}
            />
            <MetricCard
              label="Ganancia del mes"
              value={wholeMoney(servicesIncome + monthlySales)}
              detail={
                <>
                  Turnos <strong>{wholeMoney(servicesIncome)}</strong> + ventas
                </>
              }
              Icon={WalletIcon}
              tone="success"
              loading={monthQuery.isPending}
            />
            <MetricCard
              label="Ganancia por ventas"
              value={wholeMoney(monthlySales)}
              detail={
                <>
                  <strong>{monthlySalesCount}</strong> ventas en el petshop
                </>
              }
              Icon={ShoppingBagIcon}
              tone="warning"
              loading={monthQuery.isPending}
            />
            <MetricCard
              label="Horas trabajadas"
              value={`${hoursFormat.format(monthlyWorkedHours)} h`}
              detail={
                <>
                  en <strong>{workDays}</strong> días con turnos
                </>
              }
              Icon={ClockIcon}
              tone="info"
              loading={monthQuery.isPending}
            />
          </>
        )}
      </section>

      <section
        aria-labelledby="upcoming-title"
        className="bg-base-100 border-base-300 rounded-box flex flex-col gap-3.5 border p-4.5 xl:max-w-1/2"
      >
        <AppearItem className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-baseline gap-2.5">
            <h2 id="upcoming-title" className="text-lg font-bold">
              Próximos turnos
            </h2>
            <span className="text-base-content/70 text-xs">
              Los {UPCOMING_LIMIT} más cercanos
            </span>
          </div>
          <Link
            href={`/${orgId}/agenda`}
            className="text-primary-ink text-[13px] font-semibold hover:underline"
          >
            Ver agenda
          </Link>
        </AppearItem>
        {upcomingQuery.isPending ? (
          <ListSkeleton count={UPCOMING_LIMIT} />
        ) : upcomingQuery.isError ? (
          <ErrorState
            error={upcomingQuery.error}
            retry={() => {
              void upcomingQuery.refetch();
            }}
          />
        ) : upcoming.length ? (
          // The container query lets rows fit the half-width column.
          <AppearList className="@container flex w-full flex-col">
            {upcoming.map((item) => (
              <UpcomingAppointmentRow
                key={item.id}
                appointment={item}
                now={now}
                onDetails={() => setDetailId(item.id)}
              />
            ))}
          </AppearList>
        ) : (
          <div className="bg-base-100 border-base-300 rounded-box border p-8 text-center">
            <p className="text-base-content/70 text-sm">
              No hay turnos agendados para los próximos {UPCOMING_DAYS} días.
            </p>
          </div>
        )}
      </section>

      <AppearItem>
        {monthQuery.isPending ? (
          <ChartSkeleton />
        ) : monthQuery.isSuccess ? (
          <DailyIncomeChart
            key={month}
            data={daily}
            monthLabel={monthLabel}
            selectedIndex={selectedIndex}
            onSelect={(index) => setSelectedDate(daily[index].date)}
          />
        ) : null}
      </AppearItem>

      {detailIndex >= 0 ? (
        <UpcomingAppointmentModal
          appointment={upcoming[detailIndex]}
          breed={petQueries[detailIndex]?.data?.breedName}
          now={now}
          onClose={() => setDetailId(undefined)}
        />
      ) : null}
      {isCreateModalOpen ? (
        <CreateAppointmentModal
          isOpen
          onClose={() => setIsCreateModalOpen(false)}
        />
      ) : null}
    </AppearGroup>
  );
}
