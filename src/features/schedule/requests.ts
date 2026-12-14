import {
  addScheduleException,
  readScheduleExceptions,
  readScheduleSettings,
  removeScheduleException,
  simulateLatency,
  writeScheduleSettings,
} from "./mock-store";
import {
  scheduleExceptionInputSchema,
  scheduleSettingsSchema,
  type ScheduleExceptionInput,
  type ScheduleSettings,
} from "./schemas";

// Simulated until the backend exposes these endpoints (proposed names in
// propuesta-modelo-agenda.md): GET/PUT /api/schedule, GET/POST/DELETE
// /api/schedule/exceptions. Keep the signatures when switching to apiClient.

export async function getScheduleSettings(orgId: number) {
  await simulateLatency();
  return scheduleSettingsSchema.parse(readScheduleSettings(orgId));
}

export async function saveScheduleSettings(
  orgId: number,
  input: ScheduleSettings,
) {
  const settings = scheduleSettingsSchema.parse(input);
  await simulateLatency();
  writeScheduleSettings(orgId, settings);
  return settings;
}

export async function getScheduleExceptions(orgId: number) {
  await simulateLatency();
  return readScheduleExceptions(orgId).toSorted((a, b) =>
    (a.kind === "CLOSURE" ? a.startsOn : a.date).localeCompare(
      b.kind === "CLOSURE" ? b.startsOn : b.date,
    ),
  );
}

export async function createScheduleException(
  orgId: number,
  input: ScheduleExceptionInput,
) {
  const data = scheduleExceptionInputSchema.parse(input);
  await simulateLatency();
  const reason = data.reason || null;
  return addScheduleException(
    orgId,
    data.allDay
      ? {
          kind: "CLOSURE",
          startsOn: data.startsOn,
          endsOn: data.endsOn,
          reason,
        }
      : {
          kind: "BLOCK",
          date: data.startsOn,
          from: data.from,
          to: data.to,
          reason,
        },
  );
}

export async function deleteScheduleException(orgId: number, id: number) {
  await simulateLatency();
  removeScheduleException(orgId, id);
}
