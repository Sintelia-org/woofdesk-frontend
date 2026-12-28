import { addDays, addMinutes, startOfDay } from "date-fns";
import type { AppointmentSummary } from "@/features/appointments/schemas";
import {
  checkSlot,
  daySchedule,
  minutesOf,
} from "@/features/schedule/availability";
import type { Schedule, ScheduleException } from "@/features/schedule/schemas";
import { localDate } from "@/features/shared/format";

// Day-to-day readings of the agenda for the dashboard. They reuse the agenda
// rules in src/features/schedule/availability.ts, so the dashboard offers and
// flags what the appointment form announces as accepted or rejected.

type Agenda = {
  settings: Schedule;
  exceptions: ScheduleException[];
  appointments: AppointmentSummary[];
};

const byStart = (left: AppointmentSummary, right: AppointmentSummary) =>
  new Date(left.datetime).getTime() - new Date(right.datetime).getTime();

export type AgendaDay = { date: string; items: AppointmentSummary[] };

/**
 * Today, always, plus the next `limit` days that have appointments, each with
 * its appointments in start order. Cancelled appointments are left out.
 */
export function upcomingDays(
  appointments: AppointmentSummary[],
  now: Date,
  limit: number,
): AgendaDay[] {
  const today = localDate(now);
  const byDay = new Map<string, AppointmentSummary[]>();
  for (const item of appointments.toSorted(byStart)) {
    const date = localDate(new Date(item.datetime));
    if (item.state === "CANCELLED" || date < today) continue;
    byDay.set(date, [...(byDay.get(date) ?? []), item]);
  }
  const later = [...byDay.keys()]
    .filter((date) => date > today)
    .slice(0, limit)
    .map((date) => ({ date, items: byDay.get(date) ?? [] }));
  return [{ date: today, items: byDay.get(today) ?? [] }, ...later];
}

export type FreeSlot = { start: Date; end: Date; places: number };
export type FreeDay = {
  date: Date;
  closedReason: string | null;
  slots: FreeSlot[];
};

/** Start times are offered every half hour from the opening time. */
const SLOT_STEP_MINUTES = 30;

/**
 * Every start that fits a new appointment of this length, day by day from now.
 * Needs a saved schedule: without hours there are no free starts to offer.
 */
export function freeDays({
  now,
  days,
  durationMinutes,
  settings,
  exceptions,
  appointments,
}: Agenda & { now: Date; days: number; durationMinutes: number }) {
  return Array.from({ length: days }, (_, index): FreeDay => {
    const date = addDays(startOfDay(now), index);
    const schedule = daySchedule(localDate(date), settings, exceptions);
    if (schedule.closed)
      return { date, closedReason: schedule.reason, slots: [] };
    const slots: FreeSlot[] = [];
    if (!schedule.hours) return { date, closedReason: null, slots };
    for (
      let minute = minutesOf(schedule.hours.opensAt);
      minute + durationMinutes <= minutesOf(schedule.hours.closesAt);
      minute += SLOT_STEP_MINUTES
    ) {
      const start = addMinutes(date, minute);
      if (start < now) continue;
      const check = checkSlot({
        start,
        durationMinutes,
        settings,
        exceptions,
        appointments,
      });
      if (check.ok && check.capacity !== null)
        slots.push({
          start,
          end: addMinutes(start, durationMinutes),
          places: check.capacity - check.overlapping,
        });
    }
    return { date, closedReason: null, slots };
  });
}

/**
 * How many more appointments of the slots' length still fit in a day, as a
 * count that can really be booked: starts taken back to back from the
 * earliest, each adding the places free during its whole span. Split by
 * starts before and from `afternoonFromHour`.
 */
export function roomLeft(slots: FreeSlot[], afternoonFromHour: number) {
  let morning = 0;
  let afternoon = 0;
  let freeFrom = 0;
  for (const slot of slots) {
    if (slot.start.getTime() < freeFrom) continue;
    if (slot.start.getHours() < afternoonFromHour) morning += slot.places;
    else afternoon += slot.places;
    freeFrom = slot.end.getTime();
  }
  return { morning, afternoon };
}

/** The appointment that keeps an employee busy between two instants, if any. */
export function busyWith(
  employeeId: number,
  start: Date,
  end: Date,
  appointments: AppointmentSummary[],
  excludeId?: number,
) {
  return appointments.find(
    (item) =>
      item.id !== excludeId &&
      item.state !== "CANCELLED" &&
      item.employees.some((employee) => employee.id === employeeId) &&
      new Date(item.datetime) < end &&
      new Date(item.endsAt) > start,
  );
}

export type PendingItem =
  | { kind: "unclosed"; appointment: AppointmentSummary }
  | { kind: "unassigned"; appointment: AppointmentSummary }
  | { kind: "outside"; appointment: AppointmentSummary; reason: string };

/** Unassigned appointments are flagged this many days ahead. */
export const UNASSIGNED_DAYS = 7;

/**
 * Appointments that need someone to act, most urgent first: what is still
 * ahead today, then past days left open, then later days. Each appointment
 * appears once, with its most serious problem.
 */
export function pendingItems({
  now,
  settings,
  exceptions,
  appointments,
}: Agenda & { now: Date }) {
  const today = startOfDay(now);
  const tomorrow = addDays(today, 1);
  const unassignedUntil = addDays(today, UNASSIGNED_DAYS);
  const soon: PendingItem[] = [];
  const past: PendingItem[] = [];
  const later: PendingItem[] = [];
  for (const appointment of appointments
    .filter((item) => item.state === "SCHEDULED")
    .toSorted(byStart)) {
    const start = new Date(appointment.datetime);
    if (start < today) {
      past.push({ kind: "unclosed", appointment });
      continue;
    }
    // Today's appointments already under way are not flagged.
    if (start < now) continue;
    // Without other appointments only hours, closures and blocks are checked:
    // the schedule may have changed after the appointment was booked.
    const check = checkSlot({
      start,
      durationMinutes: appointment.durationMinutes,
      settings,
      exceptions,
      appointments: [],
    });
    const item: PendingItem | null = !check.ok
      ? { kind: "outside", appointment, reason: check.message }
      : !appointment.employees.length && start < unassignedUntil
        ? { kind: "unassigned", appointment }
        : null;
    if (item) (start < tomorrow ? soon : later).push(item);
  }
  return [...soon, ...past, ...later];
}
