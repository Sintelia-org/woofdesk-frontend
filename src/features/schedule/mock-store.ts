import { z } from "zod";
import {
  scheduleExceptionSchema,
  scheduleSettingsSchema,
  type ScheduleException,
  type ScheduleSettings,
} from "./schemas";

/*
 * TEMPORARY STAND-IN FOR THE BACKEND (see propuesta-modelo-agenda.md).
 *
 * woofdesk-backend does not store business hours, closures, capacity, appointment
 * duration, assigned staff or cancellations yet. Until it does, those values live in
 * this browser's localStorage, seeded with sample data so the agenda can be tested.
 * Nothing here is shared between devices or users.
 *
 * Only ./requests.ts and @/features/appointments/requests.ts read this module, so
 * replacing it with API calls does not touch any component.
 */

const STORAGE_KEY = "woofdesk:schedule-mock:v1";

/** Duration of appointments saved before durations existed (the migration default). */
export const FALLBACK_DURATION_MINUTES = 60;

const appointmentExtrasSchema = z.object({
  durationMinutes: z.number().int().positive(),
  employees: z.array(z.object({ id: z.number(), name: z.string() })),
  cancelled: z
    .object({ reason: z.string().nullable(), at: z.string() })
    .nullable(),
});
export type AppointmentExtras = z.infer<typeof appointmentExtrasSchema>;

const orgScheduleSchema = z.object({
  settings: scheduleSettingsSchema,
  exceptions: z.array(scheduleExceptionSchema),
  nextId: z.number().int(),
});
const storeSchema = z.object({
  orgs: z.record(orgScheduleSchema),
  // Appointment ids are unique across organizations, so they key the extras alone.
  appointments: z.record(appointmentExtrasSchema),
});
type Store = z.infer<typeof storeSchema>;

const emptyStore = (): Store => ({ orgs: {}, appointments: {} });

function readStore(): Store {
  if (typeof window === "undefined") return emptyStore();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = storeSchema.safeParse(raw ? JSON.parse(raw) : null);
    return parsed.success ? parsed.data : emptyStore();
  } catch {
    return emptyStore();
  }
}
function writeStore(store: Store) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
}

// Sample data: Monday to Friday 9 to 18, Saturday morning, two dogs at a time.
function seedOrg(): z.infer<typeof orgScheduleSchema> {
  const year = new Date().getFullYear();
  return {
    settings: {
      days: [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
        weekday,
        open: weekday < 7,
        opensAt: "09:00",
        closesAt: weekday === 6 ? "13:00" : "18:00",
      })),
      capacity: 2,
      defaultDurationMinutes: 60,
    },
    exceptions: [
      {
        id: 1,
        kind: "BLOCK",
        date: `${year}-12-24`,
        from: "13:00",
        to: "18:00",
        reason: "Nochebuena: cerramos temprano",
      },
      {
        id: 2,
        kind: "CLOSURE",
        startsOn: `${year}-12-25`,
        endsOn: `${year}-12-25`,
        reason: "Navidad",
      },
      {
        id: 3,
        kind: "CLOSURE",
        startsOn: `${year + 1}-01-01`,
        endsOn: `${year + 1}-01-01`,
        reason: "Año Nuevo",
      },
    ],
    nextId: 4,
  };
}

/** Simulated network delay, so pending states show up while testing. */
export const simulateLatency = () =>
  new Promise((resolve) => setTimeout(resolve, 250));

function readOrg(store: Store, orgId: number) {
  return store.orgs[orgId] ?? seedOrg();
}

/** A closure or a block before it gets its id. */
export type NewScheduleException = ScheduleException extends infer T
  ? T extends ScheduleException
    ? Omit<T, "id">
    : never
  : never;

export function readScheduleSettings(orgId: number): ScheduleSettings {
  return readOrg(readStore(), orgId).settings;
}
export function writeScheduleSettings(
  orgId: number,
  settings: ScheduleSettings,
) {
  const store = readStore();
  store.orgs[orgId] = { ...readOrg(store, orgId), settings };
  writeStore(store);
}
export function readScheduleExceptions(orgId: number): ScheduleException[] {
  return readOrg(readStore(), orgId).exceptions;
}
export function addScheduleException(
  orgId: number,
  exception: NewScheduleException,
): ScheduleException {
  const store = readStore();
  const org = readOrg(store, orgId);
  const created: ScheduleException = { ...exception, id: org.nextId };
  store.orgs[orgId] = {
    ...org,
    exceptions: [...org.exceptions, created],
    nextId: org.nextId + 1,
  };
  writeStore(store);
  return created;
}
export function removeScheduleException(orgId: number, id: number) {
  const store = readStore();
  const org = readOrg(store, orgId);
  store.orgs[orgId] = {
    ...org,
    exceptions: org.exceptions.filter((item) => item.id !== id),
  };
  writeStore(store);
}

export function readAppointmentExtras(
  id: number,
): AppointmentExtras | undefined {
  return readStore().appointments[id];
}
export function writeAppointmentExtras(id: number, extras: AppointmentExtras) {
  const store = readStore();
  store.appointments[id] = extras;
  writeStore(store);
}
export function removeAppointmentExtras(id: number) {
  const store = readStore();
  delete store.appointments[id];
  writeStore(store);
}
