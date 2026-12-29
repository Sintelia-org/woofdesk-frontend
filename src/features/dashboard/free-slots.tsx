import { addDays, format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarOffIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import { useState } from "react";
import { NavigationLink as Link } from "@/components/layout/route-navigation";
import { SelectInput } from "@/components/select-input";
import { Button } from "@/components/shadcn/button";
import type { AppointmentSummary } from "@/features/appointments/schemas";
import {
  durationPresets,
  formatDuration,
  type Schedule,
  type ScheduleException,
} from "@/features/schedule/schemas";
import { cn } from "@/lib/cn";
import {
  freeDays,
  roomLeft,
  type FreeDay,
  type FreeSlot,
} from "./agenda-insights";
import { capitalize } from "./format";
import { Panel } from "./panel";

const DAYS_PER_PAGE = 7;
/**
 * Weeks the panel can page through, starting today. 28 days stay inside the
 * dashboard's agenda query (31 days ahead); going further needs a wider query.
 */
const WEEKS = 4;
/** Starts from this hour on are listed as afternoon. */
const AFTERNOON_FROM_HOUR = 13;
/** Above this capacity the places are written instead of drawn as dots. */
const MAX_PIPS = 5;

// Share of the busiest half day, in quarters (no arbitrary heights).
const fillHeights = ["h-0.5", "h-1/4", "h-1/2", "h-3/4", "h-full"];
const quarter = (value: number, max: number) =>
  Math.min(4, Math.ceil((value / Math.max(max, 1)) * 4));

const lower = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
const placesLabel = (count: number) =>
  count === 1 ? "1 lugar" : `${count} lugares`;
const fitLabel = (count: number, duration: number) =>
  `${count} ${count === 1 ? "turno" : "turnos"} de ${formatDuration(duration)}`;

function dayName(date: Date, now: Date) {
  if (isSameDay(date, now)) return "Hoy";
  if (isSameDay(date, addDays(now, 1))) return "Mañana";
  return capitalize(format(date, "EEEE d", { locale: es }));
}

/** How many dogs more fit at that start, out of the capacity. */
function Pips({ places, capacity }: { places: number; capacity: number }) {
  if (capacity > MAX_PIPS)
    return (
      <span aria-hidden="true" className="text-success-ink text-xs">
        {places}
      </span>
    );
  return (
    <span aria-hidden="true" className="flex gap-0.5">
      {Array.from({ length: capacity }, (_, index) => (
        <span
          key={index}
          className={cn(
            "size-1.5 rounded-full",
            index < places ? "bg-success-ink" : "bg-base-300",
          )}
        />
      ))}
    </span>
  );
}

/** One day of the week: how much room is left, and whether morning or afternoon. */
function DayTile({
  day,
  now,
  selected,
  maxHalf,
  onSelect,
}: {
  day: FreeDay;
  now: Date;
  selected: boolean;
  maxHalf: number;
  onSelect: () => void;
}) {
  const room = roomLeft(day.slots, AFTERNOON_FROM_HOUR);
  const total = room.morning + room.afternoon;
  const today = isSameDay(day.date, now);
  const bar = (value: number, tone: string) => (
    <span
      className={cn(
        "flex-1 rounded-xs",
        value ? tone : "bg-current opacity-20",
        fillHeights[value ? quarter(value, maxHalf) : 0],
      )}
    />
  );
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "rounded-box flex min-w-0 cursor-pointer flex-col border p-1.5 text-left transition-colors @lg:p-2.5",
        selected
          ? "bg-neutral border-neutral text-neutral-content"
          : day.closedReason
            ? "closed-hatch border-base-300 text-base-content/60 hover:border-base-content/30"
            : "bg-base-100 border-base-300 hover:bg-base-200",
      )}
    >
      <span className="truncate text-xs font-semibold">
        {today ? "Hoy" : capitalize(format(day.date, "EEE", { locale: es }))}
        <span className={today ? "sr-only" : "hidden @lg:inline"}>
          {" "}
          {format(day.date, "d")}
        </span>
      </span>
      <span className="mt-1 text-xl leading-tight font-bold tabular-nums @xl:text-2xl">
        {day.closedReason ? "–" : total}
      </span>
      <span
        className={cn(
          "truncate text-xs",
          selected ? "opacity-80" : "text-base-content/70",
          day.closedReason ? "hidden @2xl:block" : "sr-only @lg:not-sr-only",
        )}
      >
        {day.closedReason ?? (total === 1 ? "libre" : "libres")}
      </span>
      {day.closedReason ? (
        <span className="sr-only @2xl:hidden">, {day.closedReason}</span>
      ) : (
        <>
          <span aria-hidden="true" className="mt-2 flex h-6 items-end gap-0.5">
            {bar(room.morning, selected ? "bg-base-100" : "bg-success")}
            {bar(room.afternoon, selected ? "bg-base-100/55" : "bg-success/60")}
          </span>
          <span className="sr-only">
            , {room.morning} a la mañana y {room.afternoon} a la tarde
          </span>
        </>
      )}
    </button>
  );
}

function SlotChip({
  slot,
  capacity,
  day,
  onBook,
}: {
  slot: FreeSlot;
  capacity: number;
  day: string;
  onBook?: (slot: FreeSlot) => void;
}) {
  const start = format(slot.start, "HH:mm");
  const className = cn(
    "rounded-field flex h-8 items-center gap-2 border px-2.5 text-sm font-bold tabular-nums",
    slot.places >= 2
      ? "border-success-ink/40 bg-success/15"
      : "border-base-300 bg-base-100",
  );
  const body = (
    <>
      {start}
      <Pips places={slot.places} capacity={capacity} />
    </>
  );
  if (!onBook)
    return (
      <span className={className}>
        {body}
        <span className="sr-only">, {placesLabel(slot.places)}</span>
      </span>
    );
  return (
    <button
      type="button"
      onClick={() => onBook(slot)}
      aria-label={`Agendar ${lower(day)} a las ${start}, ${placesLabel(slot.places)}`}
      className={cn(
        className,
        "cursor-pointer transition-colors",
        slot.places >= 2 ? "hover:bg-success/30" : "hover:bg-base-200",
      )}
    >
      {body}
    </button>
  );
}

/** Every free start of the picked day, morning and afternoon. */
function DayStarts({
  day,
  now,
  capacity,
  duration,
  onBook,
}: {
  day: FreeDay;
  now: Date;
  capacity: number;
  duration: number;
  onBook?: (slot: FreeSlot) => void;
}) {
  const name = dayName(day.date, now);
  const room = roomLeft(day.slots, AFTERNOON_FROM_HOUR);
  const halves = [
    {
      label: "Mañana",
      slots: day.slots.filter(
        (slot) => slot.start.getHours() < AFTERNOON_FROM_HOUR,
      ),
    },
    {
      label: "Tarde",
      slots: day.slots.filter(
        (slot) => slot.start.getHours() >= AFTERNOON_FROM_HOUR,
      ),
    },
  ];
  return (
    <div className="border-base-300 flex flex-col gap-3 border-t pt-3.5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h3 className="text-sm font-bold">
          {isSameDay(day.date, now)
            ? `Hoy, ${format(day.date, "EEEE d", { locale: es })}`
            : capitalize(format(day.date, "EEEE d 'de' MMMM", { locale: es }))}
        </h3>
        {day.slots.length ? (
          <p className="text-base-content/70 text-sm">
            {day.slots.length} {day.slots.length === 1 ? "horario" : "horarios"}
            , entran {fitLabel(room.morning + room.afternoon, duration)}
          </p>
        ) : null}
        {day.slots.length && capacity > 1 ? (
          <p className="text-base-content/70 ml-auto flex items-center gap-1.5 text-xs">
            <Pips places={capacity} capacity={capacity} />
            Lugares libres en ese horario
          </p>
        ) : null}
      </div>
      {day.closedReason ? (
        <p className="bg-base-200/60 rounded-field text-base-content/70 flex items-center gap-2.5 px-3.5 py-3 text-sm">
          <CalendarOffIcon aria-hidden="true" className="size-4.5 shrink-0" />
          No se atiende ({day.closedReason}).
        </p>
      ) : day.slots.length ? (
        halves.map((half) => (
          <div key={half.label} className="flex items-start gap-3">
            <span className="flex h-8 w-16 shrink-0 items-center text-sm font-bold">
              {half.label}
            </span>
            {half.slots.length ? (
              <ul className="flex flex-1 flex-wrap gap-1.5">
                {half.slots.map((slot) => (
                  <li key={slot.start.getTime()}>
                    <SlotChip
                      slot={slot}
                      capacity={capacity}
                      day={name}
                      onBook={onBook}
                    />
                  </li>
                ))}
              </ul>
            ) : (
              <span className="text-base-content/60 flex h-8 items-center text-sm">
                Sin lugar
              </span>
            )}
          </div>
        ))
      ) : (
        <p className="bg-base-200/60 rounded-field text-base-content/70 px-3.5 py-3 text-sm">
          {isSameDay(day.date, now) ? "Hoy ya no" : "Este día no"} queda lugar
          para un turno de {formatDuration(duration)}.
        </p>
      )}
    </div>
  );
}

/**
 * Stands in for the panel until the salon saves its schedule: with no hours or
 * capacity every time is free, so listing starts would say nothing.
 */
export function FreeSlotsUnconfigured({
  scheduleHref,
}: {
  /** Missing for roles that cannot set the schedule. */
  scheduleHref?: string;
}) {
  return (
    <Panel kind="free" subtitle="Para quien llama pidiendo turno">
      <p className="bg-base-200/60 rounded-field text-base-content/70 flex items-center gap-2.5 px-3.5 py-3 text-sm">
        <CalendarOffIcon aria-hidden="true" className="size-4.5 shrink-0" />
        <span>
          Todavía no hay un horario de atención guardado. Mientras tanto se
          puede agendar a cualquier hora, salvo en los días y horarios sin
          atención.
          {scheduleHref ? null : " Un administrador puede cargarlo."}
        </span>
      </p>
      {scheduleHref ? (
        <Link
          href={scheduleHref}
          className="text-primary-ink flex min-h-11 items-center self-start text-sm font-semibold hover:underline"
        >
          Configurar los horarios
        </Link>
      ) : null}
    </Panel>
  );
}

/**
 * Answers "when is there a place?" for a new appointment of the chosen length,
 * a week at a time from today: how many still fit each day, morning or
 * afternoon, and every free start of the picked day with its places.
 */
export function FreeSlots({
  now,
  settings,
  exceptions,
  appointments,
  onBook,
}: {
  now: Date;
  settings: Schedule;
  exceptions: ScheduleException[];
  appointments: AppointmentSummary[];
  /** Missing for roles that cannot create appointments. */
  onBook?: (start: Date, durationMinutes: number) => void;
}) {
  const [duration, setDuration] = useState(settings.defaultDurationMinutes);
  // day null: the first day of the week with room, derived on render.
  const [view, setView] = useState<{ week: number; day: number | null }>({
    week: 0,
    day: null,
  });
  const days = freeDays({
    now,
    days: WEEKS * DAYS_PER_PAGE,
    durationMinutes: duration,
    settings,
    exceptions,
    appointments,
  });
  const first = view.week * DAYS_PER_PAGE;
  const week = days.slice(first, first + DAYS_PER_PAGE);
  const rooms = week.map((day) => roomLeft(day.slots, AFTERNOON_FROM_HOUR));
  const total = rooms.reduce(
    (sum, room) => sum + room.morning + room.afternoon,
    0,
  );
  const maxHalf = Math.max(
    ...rooms.flatMap((room) => [room.morning, room.afternoon]),
  );
  const picked =
    view.day ??
    Math.max(
      0,
      week.findIndex((day) => day.slots.length),
    );
  const nextIndex = days.findIndex((day) => day.slots.length);
  const next = days[nextIndex]?.slots[0];
  const durations = [
    ...new Set([...durationPresets, settings.defaultDurationMinutes]),
  ].toSorted((left, right) => left - right);
  const book = onBook
    ? (slot: FreeSlot) => onBook(slot.start, duration)
    : undefined;
  const range = `${format(week[0].date, "d MMM", { locale: es })} al ${format(week[week.length - 1].date, "d MMM", { locale: es })}`;

  return (
    <Panel
      className="@container"
      kind="free"
      subtitle="Para quien llama pidiendo turno"
      aside={
        <SelectInput
          aria-label="Duración del turno"
          size="sm"
          searchable={false}
          className="w-44"
          value={String(duration)}
          onValueChange={(value) => setDuration(Number(value))}
          options={durations.map((minutes) => ({
            value: String(minutes),
            label: `Turno de ${formatDuration(minutes)}`,
          }))}
        />
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="flex flex-col gap-1">
          <p className="text-base-content/70 text-sm">
            <strong className="text-base-content mr-1.5 text-3xl leading-none font-bold tabular-nums">
              {total}
            </strong>
            {total === 1 ? "turno" : "turnos"} de {formatDuration(duration)}{" "}
            {total === 1 ? "entra" : "entran"}{" "}
            {view.week ? "en estos 7 días" : "en los próximos 7 días"}
          </p>
          <p className="text-base-content/70 text-sm">
            {next ? (
              <>
                Primer lugar:{" "}
                <button
                  type="button"
                  onClick={() =>
                    setView({
                      week: Math.floor(nextIndex / DAYS_PER_PAGE),
                      day: nextIndex % DAYS_PER_PAGE,
                    })
                  }
                  className="text-base-content decoration-base-content/40 cursor-pointer font-semibold underline decoration-dotted underline-offset-4 hover:decoration-solid"
                >
                  {dayName(next.start, now)} a las {format(next.start, "HH:mm")}
                </button>{" "}
                ({placesLabel(next.places)})
              </>
            ) : (
              `No hay lugar en las próximas ${WEEKS} semanas para un turno de ${formatDuration(duration)}.`
            )}
          </p>
        </div>
        <div className="flex items-center gap-1">
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Semana anterior"
            disabled={view.week === 0}
            onClick={() => setView({ week: view.week - 1, day: null })}
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
          </Button>
          <p
            aria-live="polite"
            className="min-w-28 text-center text-sm font-semibold tabular-nums"
          >
            {view.week
              ? range
              : `Hoy al ${format(week[week.length - 1].date, "d MMM", { locale: es })}`}
          </p>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Semana siguiente"
            disabled={view.week === WEEKS - 1}
            onClick={() => setView({ week: view.week + 1, day: null })}
          >
            <ChevronRightIcon aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </div>

      <div
        role="group"
        aria-label="Día a mostrar"
        className="grid grid-cols-7 gap-1 @lg:gap-1.5"
      >
        {week.map((day, index) => (
          <DayTile
            key={day.date.getTime()}
            day={day}
            now={now}
            selected={index === picked}
            maxHalf={maxHalf}
            onSelect={() => setView({ week: view.week, day: index })}
          />
        ))}
      </div>

      <DayStarts
        day={week[picked]}
        now={now}
        capacity={settings.capacity}
        duration={duration}
        onBook={book}
      />
    </Panel>
  );
}
