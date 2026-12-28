import { format, getISODay } from "date-fns";
import {
  weekdayLabels,
  type Schedule,
  type ScheduleBlock,
  type ScheduleException,
} from "./schemas";

// The agenda rules as a live preview for the calendar, the appointment form and
// the dashboard. The backend has the final word when saving: it applies the same
// rules in the organization's timezone, while these compare device-local times.

export type DaySchedule =
  /** closure: a specific closed date (holiday) rather than a weekly day off. */
  | { closed: true; reason: string; closure: boolean }
  | {
      closed: false;
      /** null while the salon has not saved its schedule: any hour goes. */
      hours: { opensAt: string; closesAt: string } | null;
      blocks: ScheduleBlock[];
    };

/** "HH:mm" as minutes since midnight. */
export const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

const weekdayPlural = (weekday: number) => {
  const name = weekdayLabels[weekday - 1].toLowerCase();
  return name.endsWith("s") ? name : name + "s";
};

/** Opening hours and blocks of a calendar day ("yyyy-MM-dd"). */
export function daySchedule(
  date: string,
  settings: Schedule,
  exceptions: ScheduleException[],
): DaySchedule {
  const closure = exceptions.find(
    (item) =>
      item.kind === "CLOSURE" && item.startsOn <= date && date <= item.endsOn,
  );
  if (closure)
    return {
      closed: true,
      reason: closure.reason ?? "Sin atención",
      closure: true,
    };
  const blocks = exceptions.filter(
    (item): item is ScheduleBlock =>
      item.kind === "BLOCK" && item.date === date,
  );
  if (!settings.configured) return { closed: false, hours: null, blocks };
  const weekday = getISODay(new Date(date + "T12:00:00"));
  const day = settings.days.find((item) => item.weekday === weekday);
  if (!day?.open)
    return {
      closed: true,
      reason: `Cerrado los ${weekdayPlural(weekday)}`,
      closure: false,
    };
  return {
    closed: false,
    hours: { opensAt: day.opensAt, closesAt: day.closesAt },
    blocks,
  };
}

/** Whether a stretch of a day ([from, to) in minutes) can take appointments. */
export function rangeStatus(
  schedule: DaySchedule,
  from: number,
  to: number,
): "open" | "closed" | "blocked" {
  if (
    schedule.closed ||
    (schedule.hours &&
      (to <= minutesOf(schedule.hours.opensAt) ||
        from >= minutesOf(schedule.hours.closesAt)))
  )
    return "closed";
  return schedule.blocks.some(
    (block) => from < minutesOf(block.to) && to > minutesOf(block.from),
  )
    ? "blocked"
    : "open";
}

type OccupyingAppointment = {
  id: number;
  datetime: string;
  endsAt: string;
  state: string;
};
export type SlotCheck =
  /** capacity: null while the salon has not saved its schedule. */
  | { ok: true; overlapping: number; capacity: number | null }
  | { ok: false; message: string };

const dogs = (count: number) => `${count} ${count === 1 ? "perro" : "perros"}`;

/**
 * Checks a new start and duration against the opening hours, closures, blocks and
 * the number of dogs the salon can take at the same time. Cancelled appointments
 * do not take a place. Hours, weekly days off and capacity only apply once the
 * salon saved its schedule; closures and blocks always do.
 */
export function checkSlot({
  start,
  durationMinutes,
  settings,
  exceptions,
  appointments,
  excludeId,
}: {
  start: Date;
  durationMinutes: number;
  settings: Schedule;
  exceptions: ScheduleException[];
  appointments: OccupyingAppointment[];
  excludeId?: number;
}): SlotCheck {
  const startMinutes = minutesOf(format(start, "HH:mm"));
  const endMinutes = startMinutes + durationMinutes;
  if (endMinutes > 24 * 60)
    return { ok: false, message: "El turno tiene que terminar el mismo día." };
  const schedule = daySchedule(
    format(start, "yyyy-MM-dd"),
    settings,
    exceptions,
  );
  if (schedule.closed)
    return {
      ok: false,
      message: `La peluquería no atiende ese día (${schedule.reason}).`,
    };
  const { hours } = schedule;
  if (
    hours &&
    (startMinutes < minutesOf(hours.opensAt) ||
      endMinutes > minutesOf(hours.closesAt))
  )
    return {
      ok: false,
      message: `Fuera del horario: ese día se atiende de ${hours.opensAt} a ${hours.closesAt}.`,
    };
  const block = schedule.blocks.find(
    (item) =>
      startMinutes < minutesOf(item.to) && endMinutes > minutesOf(item.from),
  );
  if (block)
    return {
      ok: false,
      message: `No se atiende de ${block.from} a ${block.to}${block.reason ? ` (${block.reason})` : ""}.`,
    };

  const from = start.getTime();
  const to = from + durationMinutes * 60_000;
  const others = appointments.flatMap((item) => {
    if (item.id === excludeId || item.state === "CANCELLED") return [];
    const itemStart = new Date(item.datetime).getTime();
    const itemEnd = new Date(item.endsAt).getTime();
    return itemStart < to && itemEnd > from ? [{ itemStart, itemEnd }] : [];
  });
  // The most dogs present at once happens at the start of the new appointment or
  // at the start of one of the others.
  let overlapping = 0;
  for (const point of [from, ...others.map((item) => item.itemStart)]) {
    if (point < from || point >= to) continue;
    const present = others.filter(
      (item) => item.itemStart <= point && point < item.itemEnd,
    ).length;
    overlapping = Math.max(overlapping, present);
  }
  if (!settings.configured) return { ok: true, overlapping, capacity: null };
  if (overlapping + 1 > settings.capacity)
    return {
      ok: false,
      message: `En ese horario ya hay ${dogs(overlapping)} y el máximo es ${dogs(settings.capacity)} al mismo tiempo.`,
    };
  return { ok: true, overlapping, capacity: settings.capacity };
}
