import { addDays, addMinutes, getDay, startOfDay } from "date-fns";
import type {
  AppointmentState,
  AppointmentSummary,
} from "@/features/appointments/schemas";
import type { Schedule, ScheduleException } from "@/features/schedule/schemas";
import { localDate } from "@/features/shared/format";

/**
 * Fills the day panels, the month totals and the chart with the sample agenda
 * below instead of API data, to review how the dashboard behaves when busy.
 * The page shows a notice while it is on. Set to false to use the API again.
 */
export const SHOW_EXAMPLE_AGENDA = false;

// Negative ids never collide with real records; actions on them fail in the API.
const staff = [
  { id: -1, name: "Sofía" },
  { id: -2, name: "Nico" },
  { id: -3, name: "Valen" },
];
const [sofia, nico, valen] = staff;

const pets = [
  ["Kira", "Laura Gómez"],
  ["Simón", "Martín Díaz"],
  ["Pipa", "Carla Ruiz"],
  ["Rocco", "Diego Torres"],
  ["Luna", "Ana Pérez"],
  ["Toby", "Jorge Sosa"],
  ["Mora", "Lucía Fernández"],
  ["Coco", "Pablo Romero"],
  ["Nala", "Sofía Medina"],
  ["Bruno", "Valeria Castro"],
  ["Lola", "Federico Ríos"],
  ["Milo", "Paula Herrera"],
] as const;
const petIndex = Object.fromEntries(pets.map(([name], index) => [name, index]));

const services = [
  { names: ["Baño"], price: 12000, minutes: 60 },
  { names: ["Baño", "Corte"], price: 21000, minutes: 90 },
  { names: ["Corte", "Corte de uñas"], price: 15000, minutes: 60 },
  { names: ["Baño", "Deslanado"], price: 24000, minutes: 90 },
  { names: ["Baño", "Corte", "Limpieza de oídos"], price: 26500, minutes: 90 },
];

/** Starts of the regular days, 90 minutes apart so they never overlap. */
const routineSlots = ["09:00", "10:30", "12:00", "14:30", "16:00"];
/** Saturdays close at 13:00, so only the morning slots fit. */
const SATURDAY_SLOTS = 2;
const PAST_DAYS = 40;
const AHEAD_DAYS = 31;
const CLOSURE_IN_DAYS = 3;

const settings: Schedule = {
  configured: true,
  days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
    weekday,
    open: weekday !== 7,
    opensAt: "09:00",
    closesAt: weekday === 6 ? "13:00" : "18:00",
  })),
  capacity: 2,
  defaultDurationMinutes: 60,
};

const mod = (value: number, size: number) => ((value % size) + size) % size;

export function exampleAgenda(now: Date) {
  const today = startOfDay(now);
  const appointments: AppointmentSummary[] = [];
  let nextId = 0;

  function add(
    day: number,
    time: string,
    pet: number,
    service: number,
    employees: typeof staff,
    options: { minutes?: number; state?: AppointmentState } = {},
  ) {
    const start = addDays(today, day);
    start.setHours(Number(time.slice(0, 2)), Number(time.slice(3, 5)));
    const { names, price, minutes } = services[service];
    const duration = options.minutes ?? minutes;
    const end = addMinutes(start, duration);
    const state = options.state ?? (end <= now ? "COMPLETED" : "SCHEDULED");
    nextId -= 1;
    appointments.push({
      id: nextId,
      datetime: start.toISOString(),
      endsAt: end.toISOString(),
      durationMinutes: duration,
      state,
      maintenance: mod(nextId, 4) === 0,
      petId: -(pet + 1),
      petName: pets[pet][0],
      clientId: -(pet + 1),
      clientName: pets[pet][1],
      services: [...names],
      grossPrice: price,
      netPrice: price,
      paymentMethod:
        state === "COMPLETED" ? (mod(nextId, 2) ? "CASH" : "TRANSFER") : null,
      employees,
      cancelReason: state === "CANCELLED" ? "Avisó que no podía venir" : null,
    });
  }

  // Regular days: a few appointments each, busier close to today.
  for (let day = -PAST_DAYS; day <= AHEAD_DAYS; day++) {
    const weekday = getDay(addDays(today, day));
    if (day === 0 || day === CLOSURE_IN_DAYS || weekday === 0) continue;
    const slots =
      weekday === 6 ? routineSlots.slice(0, SATURDAY_SLOTS) : routineSlots;
    const count = Math.min(
      slots.length,
      Math.abs(day) <= 7 ? 2 + mod(day, 3) : 1 + mod(day * 7, 3),
    );
    for (let index = 0; index < count; index++) {
      add(
        day,
        slots[mod(day + index * 2, slots.length)],
        mod(day * 5 + index * 3, pets.length),
        mod(day + index, services.length),
        [staff[mod(day + index, staff.length)]],
      );
    }
  }

  // Today: overlaps that fill the capacity, a cancellation and an unassigned one.
  const todayPlan: [string, string, number, typeof staff, number?][] = [
    ["09:00", "Kira", 0, [sofia]],
    ["09:30", "Luna", 1, [nico]],
    ["10:30", "Mora", 2, [sofia]],
    ["11:00", "Bruno", 4, [nico, valen], 120],
    ["11:30", "Coco", 0, [sofia]],
    ["14:00", "Nala", 2, [sofia]],
    ["15:00", "Milo", 3, [valen]],
    ["15:30", "Toby", 0, [nico]],
    ["16:30", "Simón", 1, []],
    ["17:00", "Rocco", 0, [sofia]],
  ];
  for (const [time, pet, service, employees, minutes] of todayPlan)
    add(0, time, petIndex[pet], service, employees, { minutes });
  add(0, "12:00", petIndex.Lola, 0, [valen], { state: "CANCELLED" });

  // First Monday-to-Friday day from an offset, so afternoon times stay open.
  const weekdayFrom = (offset: number) => {
    let day = offset;
    while (
      [0, 6].includes(getDay(addDays(today, day))) ||
      day === CLOSURE_IN_DAYS
    )
      day++;
    return day;
  };

  // "Para resolver": left open, unassigned and outside the opening hours.
  add(-2, "10:00", petIndex.Pipa, 1, [nico], { state: "SCHEDULED" });
  add(-5, "15:00", petIndex.Toby, 0, [valen], { state: "SCHEDULED" });
  add(weekdayFrom(1), "11:00", petIndex.Nala, 2, []);
  add(weekdayFrom(4), "16:00", petIndex.Luna, 0, []);
  add(CLOSURE_IN_DAYS, "10:30", petIndex.Rocco, 1, [sofia]);
  add(6, "18:30", petIndex.Coco, 0, [nico]);
  add(1, "15:00", petIndex.Milo, 0, [valen], { state: "CANCELLED" });

  const exceptions: ScheduleException[] = [
    {
      id: -1,
      kind: "BLOCK",
      date: localDate(today),
      from: "13:00",
      to: "14:00",
      reason: "Almuerzo del equipo",
    },
    {
      id: -2,
      kind: "CLOSURE",
      startsOn: localDate(addDays(today, CLOSURE_IN_DAYS)),
      endsOn: localDate(addDays(today, CLOSURE_IN_DAYS)),
      reason: "Feriado",
    },
  ];

  return {
    appointments: appointments.toSorted(
      (left, right) =>
        new Date(left.datetime).getTime() - new Date(right.datetime).getTime(),
    ),
    settings,
    exceptions,
    employees: staff,
  };
}
