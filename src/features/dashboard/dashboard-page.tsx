"use client";
import { useQuery } from "@tanstack/react-query";
import {
  addDays,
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
  InfoIcon,
  LayoutDashboardIcon,
  PawPrintIcon,
  PlusIcon,
  RefreshCwIcon,
  ScissorsIcon,
  ShoppingBagIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import dynamic from "next/dynamic";
import { useState, type ReactNode } from "react";
import { AppearArticle, AppearGroup, AppearItem } from "@/components/appear";
import { DetailChip, DetailServices, DetailTitle } from "@/components/detail";
import { ErrorState } from "@/components/error";
import { PawCount } from "@/components/grooming-marks";
import { GeneralHeader } from "@/components/header";
import { NavigationLink as Link } from "@/components/layout/route-navigation";
import { Modal } from "@/components/modal";
import { Button } from "@/components/shadcn/button";
import { CreateAppointmentModal } from "@/components/modals/appointments";
import { CreateSaleModal, SalesModal } from "@/components/modals/sales";
import { MonthlyDatePicker } from "@/components/date";
import { ChartSkeleton } from "@/components/skeletons";
import { calendarDay } from "@/features/appointments/calendar";
import { getAppointments } from "@/features/appointments/requests";
import {
  stateLabels,
  type AppointmentSummary,
} from "@/features/appointments/schemas";
import { getEmployeeOptions } from "@/features/employees/requests";
import { getPet } from "@/features/pets/requests";
import { getMonthSales } from "@/features/sales/requests";
import { daySchedule } from "@/features/schedule/availability";
import {
  getSchedule,
  getScheduleExceptions,
} from "@/features/schedule/requests";
import { useSession } from "@/features/session/session.client";
import type { OnboardingStatus } from "@/features/session/session.common";
import { localDate } from "@/features/shared/format";
import { cn } from "@/lib/cn";
import type { ServerError } from "@/lib/types";
import { pendingItems, upcomingDays } from "./agenda-insights";
import type { DailyIncome } from "./daily-income-chart";
import { exampleAgenda, SHOW_EXAMPLE_AGENDA } from "./example-agenda";
import { capitalize, wholeMoney } from "./format";
import { FreeSlots, FreeSlotsUnconfigured } from "./free-slots";
import { PanelPlaceholder } from "./panel";
import { PendingQueue } from "./pending-queue";
import { RollingNumber } from "./rolling-number";
import { UpcomingAgenda } from "./today-agenda";

// Recharts is only needed by this chart; load it in its own chunk.
const DailyIncomeChart = dynamic(
  () =>
    import("./daily-income-chart").then((module) => module.DailyIncomeChart),
  { loading: () => <ChartSkeleton /> },
);

// Days with appointments shown after today in "Próximos turnos".
const UPCOMING_DAY_COUNT = 5;
const AGENDA_PAST_DAYS = 28;
const AGENDA_AHEAD_DAYS = 31;
const hoursFormat = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 1,
});

// Icons keep each total's own color over the shared card gradient.
const metricTones = {
  primary: "text-primary-ink",
  warning: "text-warning-ink",
  info: "text-info-ink",
} as const;

function MetricSkeleton({ dark = false }: { dark?: boolean }) {
  const tone = dark ? "bg-neutral-content/15" : "bg-base-300";
  return (
    <>
      <span className={cn("block h-7 w-24 animate-pulse rounded-md", tone)} />
      <span className={cn("block h-3 w-32 animate-pulse rounded-full", tone)} />
    </>
  );
}

function MetricCard({
  label,
  value,
  unit,
  detail,
  Icon,
  tone,
  loading,
  action,
}: {
  label: string;
  value: string;
  /** Small text beside the value. */
  unit?: string;
  detail: ReactNode;
  Icon: LucideIcon;
  tone: keyof typeof metricTones;
  loading: boolean;
  /** A small icon button beside the label. */
  action?: ReactNode;
}) {
  return (
    <AppearArticle className="border-secondary/50 from-base-100 via-base-100 to-secondary/45 rounded-box flex flex-col gap-1.5 border bg-linear-to-br px-4 py-3.5 @5xl:col-span-2">
      <p className="text-base-content/75 flex items-center gap-2 text-xs font-semibold">
        <Icon
          aria-hidden="true"
          className={cn("size-4 shrink-0", metricTones[tone])}
        />
        <span className="min-w-0 flex-1">{label}</span>
        {action}
      </p>
      {loading ? (
        <MetricSkeleton />
      ) : (
        <>
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-2xl leading-tight font-bold tracking-tight">
            <RollingNumber value={value} />
            {unit ? (
              <span className="text-base-content/70 text-sm font-medium tracking-normal">
                {unit}
              </span>
            ) : null}
          </p>
          {/* Pinned to the card's bottom: cards in a row stretch to the
              tallest one (the dark "Ganancia del mes"), so the details line
              up along the row's foot. */}
          <div className="text-base-content/70 [&_strong]:text-base-content mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 pt-1 text-xs">
            {detail}
          </div>
        </>
      )}
    </AppearArticle>
  );
}

/**
 * The month's income, the leading total: appointments plus sales. When sales
 * failed to load it says so and names the figure as appointments only, so a
 * partial amount never passes for the total.
 */
function IncomeSpotlight({
  services,
  sales,
  loading,
}: {
  services: number;
  /** undefined when the sales could not be loaded. */
  sales: number | undefined;
  loading: boolean;
}) {
  const total = services + (sales ?? 0);
  return (
    <AppearArticle className="spotlight text-neutral-content rounded-box flex flex-col gap-1.5 px-4.5 py-3.5 @2xl:col-span-3">
      <p className="text-neutral-content/80 flex items-center gap-2 text-xs font-semibold">
        <WalletIcon
          aria-hidden="true"
          className="text-primary size-4 shrink-0"
        />
        {!loading && sales === undefined
          ? "Ganancia del mes, solo turnos"
          : "Ganancia del mes"}
      </p>
      {loading ? (
        <MetricSkeleton dark />
      ) : (
        <>
          <p className="text-3xl leading-tight font-bold tracking-tight">
            <RollingNumber value={wholeMoney(total)} />
          </p>
          {sales === undefined ? (
            <p role="alert" className="text-neutral-content/80 text-xs">
              Faltan las ventas: no se pudieron cargar.
            </p>
          ) : (
            <>
              <progress
                className="share-meter mt-0.5"
                value={services}
                max={total || 1}
                aria-label="Parte de la ganancia que viene de los turnos"
              />
              <ul className="text-neutral-content/80 flex flex-wrap gap-x-4.5 gap-y-1 text-xs">
                <li className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="bg-primary size-2 rounded-xs"
                  />
                  Turnos{" "}
                  <strong className="text-neutral-content">
                    {wholeMoney(services)}
                  </strong>
                </li>
                <li className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="bg-secondary size-2 rounded-xs"
                  />
                  Ventas{" "}
                  <strong className="text-neutral-content">
                    {wholeMoney(sales)}
                  </strong>
                </li>
              </ul>
            </>
          )}
        </>
      )}
    </AppearArticle>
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
  const end = new Date(appointment.endsAt);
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
        <Button type="button" variant="neutral" disabled className="w-full">
          <BellIcon aria-hidden="true" className="size-4" />
          Enviar recordatorio
          <span className="bg-base-content/10 rounded-full px-2 py-0.5 text-xs font-semibold">
            Próximamente
          </span>
        </Button>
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
  const isAdmin = session.data?.role === "ADMIN";
  const canWrite = isAdmin || session.data?.role === "RECEPTIONIST";
  const now = new Date();
  const today = localDate(now);
  // Sample data for every panel while SHOW_EXAMPLE_AGENDA is on; the real
  // agenda queries stay disabled meanwhile. Sales are always the real ones.
  const example = SHOW_EXAMPLE_AGENDA ? exampleAgenda(now) : undefined;
  // The picked day sets the month of every total and the day shown in the
  // chart; clicking a bar picks that day back.
  const [selectedDate, setSelectedDate] = useState(today);
  const month = selectedDate.slice(0, 7);
  // Open "Nuevo turno" modal, optionally starting at a free slot.
  const [createDraft, setCreateDraft] = useState<{
    datetime?: string;
    durationMinutes?: number;
  }>();
  const [detailId, setDetailId] = useState<number>();
  const [salesModal, setSalesModal] = useState<"list" | "create">();

  const monthStart = new Date(month + "-01T12:00:00");
  const monthEnd = endOfMonth(monthStart);
  // API boundaries are organization-local; padding covers device/organization
  // timezone differences and results are filtered by device-local day.
  const monthRange = {
    from: calendarDay(addDays(monthStart, -2)),
    to: calendarDay(addDays(monthEnd, 2)),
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
    enabled: !!orgId && !example,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const salesQuery = useQuery<
    Awaited<ReturnType<typeof getMonthSales>>,
    ServerError
  >({
    queryKey: ["sales", orgId, month],
    queryFn: () => getMonthSales(month),
    enabled: !!orgId,
    retry: false,
  });
  // Four weeks back finds appointments left open; a month ahead finds those
  // that fell outside the hours after a schedule change. API limit: 62 days.
  const agendaRange = {
    from: calendarDay(addDays(now, -AGENDA_PAST_DAYS)),
    to: calendarDay(addDays(now, AGENDA_AHEAD_DAYS)),
  };
  const agendaQuery = useQuery<
    Awaited<ReturnType<typeof getAppointments>>,
    ServerError
  >({
    queryKey: [
      "appointments",
      orgId,
      "dashboard-agenda",
      agendaRange.from,
      agendaRange.to,
    ],
    queryFn: () => getAppointments(agendaRange),
    enabled: !!orgId && !example,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const settingsQuery = useQuery({
    queryKey: ["schedule", orgId, "settings"],
    queryFn: getSchedule,
    enabled: !!orgId && !example,
  });
  const exceptionsQuery = useQuery({
    // The panels only look ahead, from today on this device.
    queryKey: ["schedule", orgId, "exceptions", today, agendaRange.to],
    queryFn: () => getScheduleExceptions({ from: today, to: agendaRange.to }),
    enabled: !!orgId && !example,
  });
  // Only the roles that assign appointments need the staff here.
  const employeesQuery = useQuery<
    Awaited<ReturnType<typeof getEmployeeOptions>>,
    ServerError
  >({
    queryKey: ["employees", orgId, "options"],
    queryFn: getEmployeeOptions,
    enabled: !!orgId && canWrite && !example,
    retry: false,
  });

  const agendaError = example
    ? null
    : (agendaQuery.error ?? settingsQuery.error ?? exceptionsQuery.error);
  const retryAgenda = () => {
    void agendaQuery.refetch();
    void settingsQuery.refetch();
    void exceptionsQuery.refetch();
  };
  const agenda = example
    ? {
        appointments: example.appointments,
        settings: example.settings,
        exceptions: example.exceptions,
      }
    : agendaQuery.data && settingsQuery.data && exceptionsQuery.data
      ? {
          appointments: agendaQuery.data,
          settings: settingsQuery.data,
          exceptions: exceptionsQuery.data,
        }
      : undefined;
  const todaySchedule = agenda
    ? daySchedule(today, agenda.settings, agenda.exceptions)
    : undefined;
  const staff = example?.employees ?? employeesQuery.data;
  const todayClosedReason = todaySchedule?.closed ? todaySchedule.reason : null;
  // Only roles that can act on an appointment see what needs fixing.
  const showPending = canWrite && !agendaError;
  const pending = agenda && canWrite ? pendingItems({ ...agenda, now }) : [];

  const agendaDays = agenda
    ? upcomingDays(agenda.appointments, now, UPCOMING_DAY_COUNT)
    : [];
  const detail = agendaDays
    .flatMap((day) => day.items)
    .find((item) => item.id === detailId);
  // Breed is not part of the appointment summary; reuse the pet detail query.
  const detailPetQuery = useQuery({
    queryKey: ["pets", orgId, "detail", detail?.petId],
    queryFn: () => getPet(detail?.petId ?? 0),
    enabled: !!orgId && !!detail && !example,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const monthPending = !example && monthQuery.isPending;
  const monthFailed = !example && monthQuery.isError;
  const monthRecords = (example?.appointments ?? monthQuery.data ?? []).filter(
    (item) => localDate(new Date(item.datetime)).startsWith(month),
  );
  const completed = monthRecords.filter((item) => item.state === "COMPLETED");
  // Cancelled appointments count neither as done nor as still to come.
  const scheduledCount = monthRecords.filter(
    (item) => item.state === "SCHEDULED",
  ).length;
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
      scheduled: items.filter((item) => item.state === "SCHEDULED").length,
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
  const workedMinutes = completed.reduce(
    (sum, item) => sum + item.durationMinutes,
    0,
  );
  const sales = salesQuery.isError ? undefined : salesQuery.data;
  const salesIncome = sales?.reduce((sum, sale) => sum + sale.amount, 0);

  return (
    <AppearGroup className="@container flex h-full min-h-0 flex-col gap-6 overflow-y-auto p-4 sm:p-6 lg:p-8">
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
            ? { text: "Nuevo turno", onClick: () => setCreateDraft({}) }
            : undefined
        }
      />

      {example ? (
        <AppearItem
          role="note"
          className="bg-info/15 text-info-ink rounded-box flex items-start gap-3 px-4 py-3 text-sm"
        >
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <p>
            <strong>Datos de ejemplo.</strong> Los turnos de los totales, el
            gráfico y los paneles del día son inventados, para probar el diseño.
            Las acciones sobre esos turnos van a fallar.
          </p>
        </AppearItem>
      ) : null}

      {session.data?.onboarding ? (
        <OnboardingReminder
          orgId={session.data.orgId}
          steps={session.data.onboarding.steps}
        />
      ) : null}

      {/* "Ganancia del mes" leads; the other three share one gradient. */}
      <section
        aria-label="Totales del mes"
        className="grid gap-4 @2xl:grid-cols-3 @5xl:grid-cols-9"
      >
        {monthFailed ? (
          <ErrorState
            className="@2xl:col-span-3 @5xl:col-span-9"
            error={monthQuery.error}
            retry={() => {
              void monthQuery.refetch();
            }}
          />
        ) : (
          <>
            <IncomeSpotlight
              services={servicesIncome}
              sales={salesIncome}
              loading={monthPending || salesQuery.isPending}
            />
            <MetricCard
              label="Turnos del mes"
              value={String(completed.length)}
              unit={
                completed.length + scheduledCount
                  ? `de ${completed.length + scheduledCount} ${completed.length + scheduledCount === 1 ? "hecho" : "hechos"}`
                  : undefined
              }
              detail={
                <>
                  <PawCount
                    done={completed.length}
                    total={completed.length + scheduledCount}
                  />
                  <span>
                    {scheduledCount ? (
                      <>
                        <strong>{scheduledCount}</strong> por completar
                      </>
                    ) : completed.length ? (
                      "Todos completados"
                    ) : (
                      "Sin turnos en este mes"
                    )}
                  </span>
                </>
              }
              Icon={ScissorsIcon}
              tone="primary"
              loading={monthPending}
            />
            <MetricCard
              label="Ganancia por ventas"
              value={salesIncome === undefined ? "–" : wholeMoney(salesIncome)}
              detail={
                sales ? (
                  <button
                    type="button"
                    onClick={() => setSalesModal("list")}
                    className="text-primary-ink cursor-pointer font-semibold hover:underline"
                  >
                    {sales.length
                      ? `Ver ${sales.length} ${sales.length === 1 ? "venta" : "ventas"} del petshop`
                      : "Ver las ventas del petshop"}
                  </button>
                ) : (
                  <>
                    No se pudieron cargar.{" "}
                    <button
                      type="button"
                      disabled={salesQuery.isFetching}
                      onClick={() => void salesQuery.refetch()}
                      className="text-primary-ink cursor-pointer font-semibold hover:underline"
                    >
                      {salesQuery.isFetching ? "Reintentando…" : "Reintentar"}
                    </button>
                  </>
                )
              }
              Icon={ShoppingBagIcon}
              tone="warning"
              loading={salesQuery.isPending}
              action={
                canWrite ? (
                  // Taller than the label: the negative margin keeps the
                  // card's rows lined up with its neighbours.
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="secondary"
                    className="-my-2"
                    aria-label="Registrar venta"
                    title="Registrar venta"
                    onClick={() => setSalesModal("create")}
                  >
                    <PlusIcon aria-hidden="true" className="size-4" />
                  </Button>
                ) : undefined
              }
            />
            <MetricCard
              label="Horas trabajadas"
              value={`${hoursFormat.format(workedMinutes / 60)} h`}
              detail={
                workDays ? (
                  <span>
                    en <strong>{workDays}</strong>{" "}
                    {workDays === 1 ? "día" : "días"} con turnos
                  </span>
                ) : (
                  "Se suman al completar turnos"
                )
              }
              Icon={ClockIcon}
              tone="info"
              loading={monthPending}
            />
          </>
        )}
      </section>

      {/* Wide content: the appointments ahead (two columns) beside "Para
          resolver" (three), then the free slots, which also show how busy
          today and the week are. Narrower content stacks in the same order. */}
      <div className="grid gap-6 @4xl:grid-cols-5">
        {/* The agenda scrolls inside its cell, so a busy week does not stretch
            the row past the panel beside it. */}
        <AppearItem className="relative flex min-w-0 flex-col @4xl:col-span-2 @4xl:min-h-96">
          {agenda && todaySchedule ? (
            <UpcomingAgenda
              className="@4xl:absolute @4xl:inset-0"
              days={agendaDays}
              now={now}
              closedReason={todayClosedReason}
              appointmentsHref={`/${orgId}/turnos`}
              onDetails={setDetailId}
              onCreate={canWrite ? () => setCreateDraft({}) : undefined}
            />
          ) : (
            // One error is enough: every day panel depends on the same data.
            <PanelPlaceholder
              className="@4xl:absolute @4xl:inset-0"
              kind="upcoming"
              error={agendaError}
              retry={retryAgenda}
              rows={4}
            />
          )}
        </AppearItem>

        {showPending ? (
          <AppearItem className="flex min-w-0 flex-col *:flex-1 @4xl:col-span-3">
            {agenda ? (
              <PendingQueue
                items={pending}
                now={now}
                isAdmin={isAdmin}
                employees={staff}
                employeesFailed={!example && employeesQuery.isError}
                appointments={agenda.appointments}
              />
            ) : (
              <PanelPlaceholder
                kind="pending"
                error={null}
                retry={retryAgenda}
              />
            )}
          </AppearItem>
        ) : null}

        {agendaError ? null : (
          <AppearItem
            className={cn(
              "flex min-w-0 flex-col *:flex-1",
              showPending ? "@4xl:col-span-5" : "@4xl:col-span-3",
            )}
          >
            {agenda && !agenda.settings.configured ? (
              <FreeSlotsUnconfigured
                scheduleHref={
                  isAdmin ? `/${orgId}/configuracion/horarios` : undefined
                }
              />
            ) : agenda ? (
              <FreeSlots
                now={now}
                settings={agenda.settings}
                exceptions={agenda.exceptions}
                appointments={agenda.appointments}
                onBook={
                  canWrite
                    ? (start, durationMinutes) =>
                        setCreateDraft({
                          datetime: format(start, "yyyy-MM-dd'T'HH:mm"),
                          durationMinutes,
                        })
                    : undefined
                }
              />
            ) : (
              <PanelPlaceholder kind="free" error={null} retry={retryAgenda} />
            )}
          </AppearItem>
        )}
      </div>

      <AppearItem>
        {monthPending ? (
          <ChartSkeleton />
        ) : example || monthQuery.isSuccess ? (
          <DailyIncomeChart
            key={month}
            data={daily}
            monthLabel={monthLabel}
            selectedIndex={selectedIndex}
            onSelect={(index) => setSelectedDate(daily[index].date)}
          />
        ) : null}
      </AppearItem>

      {detail ? (
        <UpcomingAppointmentModal
          appointment={detail}
          breed={detailPetQuery.data?.breedName}
          now={now}
          onClose={() => setDetailId(undefined)}
        />
      ) : null}
      {createDraft ? (
        <CreateAppointmentModal
          isOpen
          initialDatetime={createDraft.datetime}
          initialDuration={createDraft.durationMinutes}
          onClose={() => setCreateDraft(undefined)}
        />
      ) : null}
      {salesModal === "list" ? (
        <SalesModal
          isOpen
          month={month}
          onClose={() => setSalesModal(undefined)}
        />
      ) : null}
      {salesModal === "create" ? (
        <CreateSaleModal isOpen onClose={() => setSalesModal(undefined)} />
      ) : null}
    </AppearGroup>
  );
}
