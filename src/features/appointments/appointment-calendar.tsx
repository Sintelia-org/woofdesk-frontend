"use client";

import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { format, getWeek, isSameMonth } from "date-fns";
import { es } from "date-fns/locale";
import {
  ArrowLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  GripVerticalIcon,
  PencilIcon,
  PlusIcon,
  SearchXIcon,
} from "lucide-react";
import { MonthlyDatePicker } from "@/components/date";
import { SelectInput } from "@/components/select-input";
import { Button } from "@/components/shadcn/button";
import { LoadingSpinner } from "@/components/loading";
import {
  daySchedule,
  minutesOf,
  rangeStatus,
  type DaySchedule,
} from "@/features/schedule/availability";
import type { Schedule, ScheduleException } from "@/features/schedule/schemas";
import { cn } from "@/lib/cn";
import type { AppointmentSummary } from "./schemas";
import {
  calendarDate,
  calendarDay,
  calendarDays,
  calendarDragSchema,
  calendarRange,
  calendarSlots,
  calendarTargetSchema,
  calendarTime,
  openCalendarDay,
  stepCalendar,
  type CalendarState,
  type CalendarTarget,
} from "./calendar";

type CalendarProps = {
  state: CalendarState;
  onStateChange: (state: CalendarState) => void;
  appointments: AppointmentSummary[];
  /** Opening hours, closures and capacity; undefined while loading. */
  schedule?: { settings: Schedule; exceptions: ScheduleException[] };
  canWrite: boolean;
  pendingId?: number;
  loading: boolean;
  error?: ReactNode;
  onCreate: (datetime: string) => void;
  onView: (id: number) => void;
  onEdit: (id: number) => void;
  onMove: (id: number, target: CalendarTarget) => void;
};
type EventProps = Pick<
  CalendarProps,
  "canWrite" | "pendingId" | "onView" | "onEdit"
>;
const collisionDetection: CollisionDetection = (args) =>
  args.pointerCoordinates ? pointerWithin(args) : rectIntersection(args);

const keyboardCoordinates: KeyboardCoordinateGetter = (
  event,
  { context, currentCoordinates },
) => {
  const rect = context.collisionRect;
  if (
    !rect ||
    !["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.code)
  )
    return;
  event.preventDefault();
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  const vertical = event.code === "ArrowUp" || event.code === "ArrowDown";
  const positive = event.code === "ArrowDown" || event.code === "ArrowRight";
  const candidates = context.droppableContainers
    .getEnabled()
    .flatMap((container) => {
      const target = context.droppableRects.get(container.id);
      if (!target) return [];
      if (
        x >= target.left &&
        x <= target.right &&
        y >= target.top &&
        y <= target.bottom
      )
        return [];
      const dx = target.left + target.width / 2 - x;
      const dy = target.top + target.height / 2 - y;
      const along = vertical ? dy : dx;
      const across = Math.abs(vertical ? dx : dy);
      return (positive ? along > 4 : along < -4) &&
        across < (vertical ? target.width : target.height) / 2
        ? [{ target, distance: Math.abs(along) + across }]
        : [];
    })
    .sort((a, b) => a.distance - b.distance);
  const next = candidates[0]?.target;
  if (next)
    return {
      x: currentCoordinates.x + next.left + next.width / 2 - x,
      y: currentCoordinates.y + next.top + next.height / 2 - y,
    };
};

function eventColor(appointment: AppointmentSummary) {
  return appointment.state === "CANCELLED"
    ? "border-base-300 bg-base-200 text-base-content/60"
    : appointment.state === "COMPLETED"
      ? "border-success/30 bg-success/10"
      : appointment.maintenance
        ? "border-info/30 bg-info/10"
        : "border-primary/35 bg-primary/10";
}
const staffNames = (appointment: AppointmentSummary) =>
  appointment.employees.map((employee) => employee.name).join(", ");

function CalendarEvent({
  appointment,
  canWrite,
  pendingId,
  onView,
  onEdit,
  block = false,
}: EventProps & {
  appointment: AppointmentSummary;
  /** Fills a block as tall as the appointment (week and day views). */
  block?: boolean;
}) {
  const writable = canWrite && appointment.state === "SCHEDULED";
  const cancelled = appointment.state === "CANCELLED";
  const range = `${calendarTime(appointment.datetime)} a ${calendarTime(appointment.endsAt)}`;
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } =
    useDraggable({
      id: `appointment-${appointment.id}`,
      data: { appointmentId: appointment.id },
      disabled: !writable || pendingId !== undefined,
    });
  return (
    <div
      ref={setNodeRef}
      data-appointment-id={appointment.id}
      className={cn(
        "group/event flex min-w-0 gap-0.5 rounded-md border px-1 py-1 text-xs",
        block ? "h-full items-start overflow-hidden shadow-xs" : "items-center",
        eventColor(appointment),
        isDragging && "opacity-30",
      )}
      aria-busy={appointment.id === pendingId || undefined}
    >
      {writable ? (
        <button
          type="button"
          ref={setActivatorNodeRef}
          {...attributes}
          {...listeners}
          aria-label={`Mover turno de ${appointment.petName}`}
          disabled={pendingId !== undefined}
          className="text-base-content/45 flex w-5 shrink-0 cursor-grab touch-none items-center justify-center self-stretch rounded-sm active:cursor-grabbing disabled:cursor-not-allowed"
        >
          <GripVerticalIcon aria-hidden="true" className="size-3.5" />
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onView(appointment.id)}
        aria-label={`Ver turno de ${appointment.petName}, de ${range}${cancelled ? ", cancelado" : ""}`}
        title={`${appointment.petName} · ${appointment.clientName}\n${appointment.services.join(", ")}\n${range}${appointment.employees.length ? `\nAtiende: ${staffNames(appointment)}` : ""}`}
        className={cn(
          "min-w-0 flex-1 rounded-sm px-0.5 text-left",
          block && "self-stretch",
        )}
      >
        {block ? (
          <>
            <span
              className={cn(
                "block truncate font-semibold",
                cancelled && "line-through",
              )}
            >
              {appointment.petName}
            </span>
            <span className="block truncate text-[10px] tabular-nums">
              {range}
            </span>
            <span className="text-base-content/55 block truncate text-[10px]">
              {appointment.clientName}
            </span>
            {appointment.employees.length ? (
              <span className="text-base-content/70 block truncate text-[10px]">
                {staffNames(appointment)}
              </span>
            ) : null}
          </>
        ) : (
          <>
            <span className="flex items-center justify-between gap-1">
              <span
                className={cn(
                  "truncate font-semibold",
                  cancelled && "line-through",
                )}
              >
                {appointment.petName}
              </span>
              <time
                dateTime={appointment.datetime}
                className="shrink-0 text-[10px] tabular-nums"
              >
                {calendarTime(appointment.datetime)}
              </time>
            </span>
            <span className="text-base-content/55 block truncate text-[10px]">
              {appointment.clientName}
            </span>
          </>
        )}
      </button>
      {appointment.id === pendingId ? (
        <LoadingSpinner
          aria-label="Guardando horario"
          className="size-3.5 shrink-0"
        />
      ) : writable ? (
        <button
          type="button"
          aria-label={`Editar turno de ${appointment.petName}`}
          className="text-base-content/50 hover:text-base-content shrink-0 rounded-sm p-0.5"
          onClick={() => onEdit(appointment.id)}
        >
          <PencilIcon aria-hidden="true" className="size-3" />
        </button>
      ) : null}
    </div>
  );
}

function MonthDay({
  date,
  state,
  day,
  appointments,
  onStateChange,
  onCreate,
  ...eventProps
}: EventProps &
  Pick<CalendarProps, "onStateChange" | "onCreate"> & {
    date: string;
    state: CalendarState;
    day?: DaySchedule;
    appointments: AppointmentSummary[];
  }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day-${date}`,
    data: { date },
    disabled: !eventProps.canWrite || eventProps.pendingId !== undefined,
  });
  const today = date === calendarDay(new Date());
  const outside = !isSameMonth(calendarDate(date), calendarDate(state.date));
  const closed = day?.closed ? day : undefined;
  const firstBlock = day && !day.closed ? day.blocks[0] : undefined;
  return (
    <div
      ref={setNodeRef}
      data-calendar-date={date}
      className={cn(
        "group/day border-secondary/25 min-h-24 min-w-0 border-r border-b p-1.5 md:min-h-32 md:p-2",
        closed ? "closed-hatch" : outside ? "bg-base-100/70" : "bg-white",
        outside && closed && "opacity-60",
        isOver && "bg-primary/15 ring-primary ring-2 ring-inset",
      )}
    >
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label={`Ver día ${date}`}
          onClick={() => onStateChange(openCalendarDay(state, date))}
          className={cn(
            "flex size-6 shrink-0 items-center justify-center rounded-sm text-xs tabular-nums",
            today
              ? "bg-primary text-primary-content font-semibold"
              : outside
                ? "text-base-content/35"
                : "hover:bg-secondary/20",
          )}
        >
          {calendarDate(date).getDate()}
        </button>
        {closed ? (
          <span
            title={closed.reason}
            className="text-base-content/60 truncate rounded-sm bg-white/80 px-1 text-[10px] font-medium"
          >
            Cerrado
          </span>
        ) : eventProps.canWrite ? (
          <button
            type="button"
            aria-label={`Agregar turno el ${date}`}
            disabled={eventProps.pendingId !== undefined}
            onClick={() =>
              onCreate(
                date +
                  "T" +
                  (day && !day.closed && day.hours
                    ? day.hours.opensAt
                    : "09:00"),
              )
            }
            className="text-base-content/45 hover:text-primary hidden rounded-sm p-0.5 md:block"
          >
            <PlusIcon className="size-3.5" />
          </button>
        ) : null}
      </div>
      {closed?.closure ? (
        <p className="text-base-content/65 mb-1 hidden truncate text-[10px] md:block">
          {closed.reason}
        </p>
      ) : firstBlock ? (
        <p
          className="text-base-content/65 mb-1 hidden truncate text-[10px] md:block"
          title={firstBlock.reason ?? undefined}
        >
          Sin atención {firstBlock.from} a {firstBlock.to}
        </p>
      ) : null}
      <div className="hidden space-y-1 md:block">
        {appointments.slice(0, 3).map((appointment) => (
          <CalendarEvent
            key={appointment.id}
            appointment={appointment}
            {...eventProps}
          />
        ))}
        {appointments.length > 3 ? (
          <button
            type="button"
            className="text-base-content/60 px-1 text-xs hover:underline"
            onClick={() => onStateChange(openCalendarDay(state, date))}
          >
            +{appointments.length - 3} turnos más
          </button>
        ) : null}
      </div>
      {appointments.length ? (
        <button
          type="button"
          aria-label={`Ver ${appointments.length} turnos del ${date}`}
          className="bg-primary/15 text-base-content flex rounded-sm px-1.5 py-0.5 text-[10px] font-medium md:hidden"
          onClick={() => onStateChange(openCalendarDay(state, date))}
        >
          {appointments.length}
        </button>
      ) : null}
    </div>
  );
}

function TimeSlot({
  date,
  time,
  status,
  onCreate,
  ...eventProps
}: EventProps &
  Pick<CalendarProps, "onCreate"> & {
    date: string;
    time: string;
    status: "open" | "closed" | "blocked";
  }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `slot-${date}-${time}`,
    data: { date, time },
    disabled: !eventProps.canWrite || eventProps.pendingId !== undefined,
  });
  return (
    <div
      ref={setNodeRef}
      data-calendar-slot={date + "T" + time}
      className={cn(
        "group/slot border-secondary/25 relative h-16 min-w-0 border-r border-b",
        time.endsWith("30") && "border-b-dashed",
        isOver ? "bg-primary/15 ring-primary ring-2 ring-inset" : "bg-white",
      )}
    >
      {eventProps.canWrite && status === "open" ? (
        <button
          type="button"
          aria-label={`Agregar turno el ${date} a las ${time}`}
          disabled={eventProps.pendingId !== undefined}
          onClick={() => onCreate(date + "T" + time)}
          className="text-primary/70 hover:bg-primary/5 focus-visible:bg-primary/10 absolute inset-0 flex items-center justify-center"
        >
          <PlusIcon
            aria-hidden="true"
            className="size-4 opacity-0 group-focus-within/slot:opacity-100 group-hover/slot:opacity-100"
          />
        </button>
      ) : null}
    </div>
  );
}

const DAY_MINUTES = 24 * 60;
/** Vertical position in the timed grid: each half-hour row is 4rem tall. */
const rowRem = (minutes: number) => `${(minutes / 30) * 4}rem`;
const minutesInDay = (datetime: string) => {
  const date = new Date(datetime);
  return date.getHours() * 60 + date.getMinutes();
};

/**
 * Places a day's appointments in side-by-side lanes: overlapping appointments
 * share the column width, the way a salon with several tables works.
 */
function layoutDay(appointments: AppointmentSummary[]) {
  const sorted = appointments
    .map((appointment) => {
      const start = minutesInDay(appointment.datetime);
      return {
        appointment,
        start,
        end: Math.min(start + appointment.durationMinutes, DAY_MINUTES),
      };
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: ((typeof sorted)[number] & { lane: number; lanes: number })[] =
    [];
  let cluster: ((typeof sorted)[number] & { lane: number })[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = -1;
  const flush = () => {
    for (const item of cluster)
      placed.push({ ...item, lanes: laneEnds.length });
    cluster = [];
    laneEnds = [];
    clusterEnd = -1;
  };
  for (const item of sorted) {
    if (cluster.length && item.start >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= item.start);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(item.end);
    } else laneEnds[lane] = item.end;
    cluster.push({ ...item, lane });
    clusterEnd = Math.max(clusterEnd, item.end);
  }
  flush();
  return placed;
}

/** Stretches of a day without service, drawn over the grid. */
function closedBands(day: DaySchedule) {
  if (day.closed) return [{ from: 0, to: DAY_MINUTES, label: day.reason }];
  return [
    ...(day.hours
      ? [
          { from: 0, to: minutesOf(day.hours.opensAt), label: null },
          {
            from: minutesOf(day.hours.closesAt),
            to: DAY_MINUTES,
            label: null,
          },
        ]
      : []),
    ...day.blocks.map((block) => ({
      from: minutesOf(block.from),
      to: minutesOf(block.to),
      label: `${block.from} a ${block.to} · ${block.reason ?? "Sin atención"}`,
    })),
  ].filter((band) => band.to > band.from);
}

function TimedCalendar({
  state,
  schedule,
  appointments,
  onStateChange,
  ...eventProps
}: EventProps &
  Pick<CalendarProps, "onCreate" | "onStateChange" | "schedule"> & {
    state: CalendarState;
    appointments: AppointmentSummary[];
  }) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const days = calendarDays(state);
  const schedules = new Map(
    days.map((date) => [
      date,
      schedule
        ? daySchedule(date, schedule.settings, schedule.exceptions)
        : undefined,
    ]),
  );
  // Opens scrolled to the first appointment, or else to the opening time.
  const firstHour = useRef(
    appointments.length
      ? Math.min(
          ...appointments.map((item) => new Date(item.datetime).getHours()),
        )
      : Math.min(
          ...[...schedules.values()].map((day) =>
            day && !day.closed && day.hours
              ? Number(day.hours.opensAt.slice(0, 2))
              : 8,
          ),
        ),
  );
  useEffect(() => {
    const scroller = scrollRef.current;
    const time = String(firstHour.current).padStart(2, "0") + ":00";
    const target = scroller?.querySelector<HTMLElement>(
      `[data-hour="${time}"]`,
    );
    if (scroller && target) scroller.scrollTop = target.offsetTop - 56;
  }, []);
  const byDay = new Map<string, AppointmentSummary[]>();
  for (const item of appointments) {
    const date = calendarDay(new Date(item.datetime));
    const group = byDay.get(date) ?? [];
    group.push(item);
    byDay.set(date, group);
  }
  return (
    <div
      ref={scrollRef}
      className="relative min-h-0 flex-1 overflow-auto overscroll-contain"
    >
      <div
        className={cn(
          "relative grid",
          state.view === "week" && "min-w-[56rem]",
        )}
        style={{
          gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))`,
        }}
      >
        <div className="bg-base-100 border-secondary/30 text-base-content/45 sticky top-0 z-20 flex h-14 items-center justify-center border-r border-b text-[10px]">
          24 h
        </div>
        {days.map((date) => {
          const day = schedules.get(date);
          return (
            <button
              type="button"
              key={date}
              onClick={() => onStateChange(openCalendarDay(state, date))}
              aria-label={`Ver día ${date}${day?.closed ? `, cerrado: ${day.reason}` : ""}`}
              className="bg-base-100 border-secondary/30 sticky top-0 z-20 flex h-14 items-center justify-center gap-2 border-r border-b text-sm"
            >
              <span className="text-base-content/60 capitalize">
                {format(
                  calendarDate(date),
                  state.view === "day" ? "EEEE" : "EEE",
                  { locale: es },
                )}
              </span>
              <span
                className={cn(
                  "flex size-7 items-center justify-center rounded-full font-semibold",
                  date === calendarDay(new Date()) &&
                    "bg-primary text-primary-content",
                )}
              >
                {calendarDate(date).getDate()}
              </span>
              {day?.closed ? (
                <span className="text-base-content/55 text-[10px] font-medium">
                  Cerrado
                </span>
              ) : null}
            </button>
          );
        })}
        {calendarSlots.map((time) => (
          <Fragment key={time}>
            <div
              data-hour={time}
              className="bg-base-100/50 border-secondary/25 text-base-content/50 h-16 border-r border-b px-1 pt-2 text-center text-[10px] tabular-nums"
            >
              {time}
            </div>
            {days.map((date) => {
              const day = schedules.get(date);
              const from = minutesOf(time);
              return (
                <TimeSlot
                  key={date + time}
                  date={date}
                  time={time}
                  status={day ? rangeStatus(day, from, from + 30) : "open"}
                  {...eventProps}
                />
              );
            })}
          </Fragment>
        ))}
        {/* One layer per day, out of the grid flow: closed hours and appointments
            as tall as their duration. */}
        {days.map((date, index) => {
          const day = schedules.get(date);
          return (
            <div
              key={date}
              className="pointer-events-none absolute bottom-0 z-10"
              style={{
                top: "3.5rem",
                left: `calc(3.5rem + (100% - 3.5rem) * ${index} / ${days.length})`,
                width: `calc((100% - 3.5rem) / ${days.length})`,
              }}
            >
              {day
                ? closedBands(day).map((band) => (
                    <div
                      key={band.from}
                      className="closed-hatch border-secondary/20 absolute inset-x-0 border-y"
                      style={{
                        top: rowRem(band.from),
                        height: rowRem(band.to - band.from),
                      }}
                    >
                      {band.label ? (
                        <span className="text-base-content/70 sticky top-16 m-1 inline-block max-w-[calc(100%-0.5rem)] truncate rounded-sm bg-white/85 px-1.5 py-0.5 text-[10px] font-medium">
                          {band.label}
                        </span>
                      ) : null}
                    </div>
                  ))
                : null}
              {layoutDay(byDay.get(date) ?? []).map(
                ({ appointment, start, end, lane, lanes }) => (
                  <div
                    key={appointment.id}
                    className="pointer-events-auto absolute p-0.5"
                    style={{
                      top: rowRem(start),
                      height: rowRem(Math.max(end - start, 20)),
                      left: `${(lane / lanes) * 100}%`,
                      width: `${100 / lanes}%`,
                    }}
                  >
                    <CalendarEvent
                      block
                      appointment={appointment}
                      {...eventProps}
                    />
                  </div>
                ),
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function AppointmentCalendar({
  state,
  onStateChange,
  appointments,
  schedule,
  canWrite,
  pendingId,
  loading,
  error,
  onCreate,
  onView,
  onEdit,
  onMove,
}: CalendarProps) {
  const [dragId, setDragId] = useState<number>();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 250, tolerance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: keyboardCoordinates,
      scrollBehavior: "auto",
    }),
  );
  const range = calendarRange(state);
  const days = calendarDays(state);
  const active = appointments.find((item) => item.id === dragId);
  const grouped = new Map<string, AppointmentSummary[]>();
  for (const item of appointments) {
    const date = calendarDay(new Date(item.datetime));
    const group = grouped.get(date) ?? [];
    group.push(item);
    grouped.set(date, group);
  }
  const eventProps = { canWrite, pendingId, onView, onEdit };
  const dateTitle = format(
    calendarDate(state.date),
    state.view === "day" ? "d 'de' MMMM 'de' yyyy" : "MMMM yyyy",
    { locale: es },
  );
  return (
    <section
      aria-label="Calendario de turnos"
      className="border-secondary/35 bg-base-100 flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border shadow-sm"
    >
      <header className="bg-neutral text-neutral-content flex shrink-0 flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
        <div className="flex min-w-0 items-center gap-3">
          <div
            aria-hidden="true"
            className="border-secondary/40 flex w-12 shrink-0 flex-col overflow-hidden rounded-lg border bg-white text-center"
          >
            <span className="bg-base-100 text-base-content/60 py-0.5 text-[9px] uppercase">
              {format(calendarDate(state.date), "MMM", { locale: es })}
            </span>
            <span className="text-primary py-1 text-lg font-bold">
              {calendarDate(state.date).getDate()}
            </span>
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold first-letter:uppercase sm:text-lg">
                {dateTitle}
              </h2>
              {state.view !== "day" ? (
                <span className="border-secondary/25 bg-base-100/10 rounded border px-1.5 text-[10px]">
                  Semana{" "}
                  {getWeek(calendarDate(state.date), { weekStartsOn: 1 })}
                </span>
              ) : null}
            </div>
            <p className="text-neutral-content/70 mt-0.5 text-xs">
              {state.view === "day"
                ? format(calendarDate(state.date), "EEEE", { locale: es })
                : `${format(calendarDate(range.from), "d MMM", { locale: es })} – ${format(calendarDate(range.to), "d MMM yyyy", { locale: es })}`}
            </p>
          </div>
        </div>
        <div className="text-base-content flex flex-wrap items-center gap-2">
          {state.view === "day" && state.back ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={pendingId !== undefined}
              onClick={() =>
                onStateChange({ view: state.back ?? "month", date: state.date })
              }
            >
              <ArrowLeftIcon aria-hidden="true" className="size-4" />
              {state.back === "week" ? "Volver a la semana" : "Volver al mes"}
            </Button>
          ) : null}
          <div className="border-secondary/40 flex overflow-hidden rounded-sm border bg-white">
            <button
              type="button"
              aria-label="Período anterior"
              className="hover:bg-secondary/10 flex size-8 items-center justify-center disabled:opacity-40"
              disabled={pendingId !== undefined}
              onClick={() => onStateChange(stepCalendar(state, -1))}
            >
              <ChevronLeftIcon className="size-4" />
            </button>
            <button
              type="button"
              className="border-secondary/40 hover:bg-secondary/10 border-x px-2.5 text-xs font-medium disabled:opacity-40"
              disabled={pendingId !== undefined}
              onClick={() =>
                onStateChange({ ...state, date: calendarDay(new Date()) })
              }
            >
              Hoy
            </button>
            <button
              type="button"
              aria-label="Período siguiente"
              className="hover:bg-secondary/10 flex size-8 items-center justify-center disabled:opacity-40"
              disabled={pendingId !== undefined}
              onClick={() => onStateChange(stepCalendar(state, 1))}
            >
              <ChevronRightIcon className="size-4" />
            </button>
          </div>
          <MonthlyDatePicker
            value={state.date}
            disabled={pendingId !== undefined}
            aria-label="Ir a fecha"
            className="h-8 w-52 bg-white text-xs"
            onChange={(date) => onStateChange({ ...state, date })}
          />
          <SelectInput
            size="sm"
            className="h-8 w-28 sm:w-40"
            aria-label="Vista del calendario"
            label="Vista"
            value={state.view}
            disabled={pendingId !== undefined}
            options={[
              { value: "month", label: "Mes" },
              { value: "week", label: "Semana" },
              { value: "day", label: "Día" },
            ]}
            onValueChange={(view) => {
              if (view === "week" || view === "month")
                onStateChange({ view, date: state.date });
              else if (view === "day")
                onStateChange(openCalendarDay(state, state.date));
            }}
          />
          {canWrite ? (
            <Button
              size="sm"
              disabled={pendingId !== undefined || loading || Boolean(error)}
              onClick={() => onCreate(state.date + "T09:00")}
            >
              <PlusIcon className="size-4" />
              Agregar turno
            </Button>
          ) : null}
        </div>
      </header>
      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              "Para mover un turno, presioná espacio, usá las flechas para elegir un día u horario y presioná espacio para guardar. Escape cancela.",
          },
          announcements: {
            onDragStart: () => "Turno seleccionado para reprogramar.",
            onDragOver: ({ over }) => {
              const target = calendarTargetSchema.safeParse(over?.data.current);
              return target.success
                ? `Destino: ${target.data.date} ${target.data.time ?? ""}.`
                : "Fuera del calendario.";
            },
            onDragEnd: ({ over }) =>
              over ? "Nuevo horario seleccionado." : "Movimiento cancelado.",
            onDragCancel: () => "Movimiento cancelado.",
          },
        }}
        onDragStart={({ active }) => {
          const data = calendarDragSchema.safeParse(active.data.current);
          if (data.success) setDragId(data.data.appointmentId);
        }}
        onDragCancel={() => setDragId(undefined)}
        onDragEnd={({ active, over }) => {
          setDragId(undefined);
          const source = calendarDragSchema.safeParse(active.data.current);
          const target = calendarTargetSchema.safeParse(over?.data.current);
          if (
            source.success &&
            target.success &&
            pendingId === undefined &&
            canWrite
          )
            onMove(source.data.appointmentId, target.data);
        }}
      >
        {loading ? (
          <div
            role="status"
            className="flex min-h-0 flex-1 items-center justify-center gap-3 p-8"
          >
            <LoadingSpinner />{" "}
            <span className="text-base-content/60 text-sm">
              Cargando turnos…
            </span>
          </div>
        ) : error ? (
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{error}</div>
        ) : state.view === "month" ? (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="bg-base-100 border-secondary/30 text-base-content/60 sticky top-0 z-20 grid grid-cols-7 border-b text-center text-xs">
              {["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].map((day) => (
                <span
                  key={day}
                  className="border-secondary/25 border-r py-2.5 capitalize"
                >
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {days.map((date) => (
                <MonthDay
                  key={date}
                  date={date}
                  state={state}
                  day={
                    schedule
                      ? daySchedule(
                          date,
                          schedule.settings,
                          schedule.exceptions,
                        )
                      : undefined
                  }
                  appointments={grouped.get(date) ?? []}
                  onStateChange={onStateChange}
                  onCreate={onCreate}
                  {...eventProps}
                />
              ))}
            </div>
          </div>
        ) : (
          <TimedCalendar
            key={state.view + state.date}
            state={state}
            schedule={schedule}
            appointments={appointments}
            onStateChange={onStateChange}
            onCreate={onCreate}
            {...eventProps}
          />
        )}
        <DragOverlay dropAnimation={null} transition="none">
          {active ? (
            <div
              className={cn(
                "pointer-events-none rounded-lg border p-2 text-xs shadow-lg",
                eventColor(active),
              )}
            >
              <p className="font-semibold">
                {active.petName}, {calendarTime(active.datetime)} a{" "}
                {calendarTime(active.endsAt)}
              </p>
              <p className="text-base-content/60">{active.clientName}</p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
      <footer className="border-secondary/30 text-base-content/55 flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-3 py-2 text-[10px]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="bg-primary size-1.5 rounded-full" />
            Agendado
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-info size-1.5 rounded-full" />
            Mantenimiento
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-success size-1.5 rounded-full" />
            Completado
          </span>
          <span className="flex items-center gap-1">
            <span className="bg-base-300 size-1.5 rounded-full" />
            Cancelado
          </span>
          <span className="flex items-center gap-1">
            <span className="closed-hatch border-secondary/40 size-2.5 rounded-xs border" />
            Sin atención
          </span>
          {!appointments.length && !loading && !error ? (
            <span className="flex items-center gap-1">
              <SearchXIcon className="size-3" />
              No hay turnos en este período.
            </span>
          ) : null}
        </div>
        <span>
          Horarios de este dispositivo. El alto de cada turno es su duración
          {schedule?.settings.configured
            ? `; se atienden hasta ${schedule.settings.capacity} ${schedule.settings.capacity === 1 ? "perro" : "perros"} a la vez.`
            : "."}
        </span>
      </footer>
    </section>
  );
}
