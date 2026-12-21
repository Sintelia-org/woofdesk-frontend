import { addDays, format } from "date-fns";
import { apiClient } from "@/lib/http/client";
import { UserFacingError } from "@/lib/query";
import { checkSlot } from "@/features/schedule/availability";
import {
  FALLBACK_DURATION_MINUTES,
  readAppointmentExtras,
  removeAppointmentExtras,
  simulateLatency,
  writeAppointmentExtras,
} from "@/features/schedule/mock-store";
import {
  getScheduleExceptions,
  getScheduleSettings,
} from "@/features/schedule/requests";
import {
  apiAppointmentSchema,
  apiAppointmentSummarySchema,
  appointmentInputSchema,
  type AppointmentInput,
  type AppointmentState,
} from "./schemas";

export type AppointmentParams = {
  from: string;
  to: string;
  state?: AppointmentState;
  petId?: number;
  clientId?: number;
  maintenance?: boolean;
};
type AssignedEmployee = { id: number; name: string };

/**
 * Adds the agenda fields the API does not return yet (duration, end, assigned
 * staff and cancellation), read from the simulated store. When the backend
 * returns them, parse its response with the full schema and drop this step.
 */
function withSchedule<
  T extends { id: number; datetime: string; state: "SCHEDULED" | "COMPLETED" },
>({ state: apiState, ...item }: T) {
  const extras = readAppointmentExtras(item.id);
  const durationMinutes = extras?.durationMinutes ?? FALLBACK_DURATION_MINUTES;
  // A completed appointment wins over a stale simulated cancellation.
  const cancelled = apiState === "SCHEDULED" ? extras?.cancelled : null;
  const state: AppointmentState = cancelled ? "CANCELLED" : apiState;
  return {
    ...item,
    state,
    durationMinutes,
    endsAt: new Date(
      new Date(item.datetime).getTime() + durationMinutes * 60_000,
    ).toISOString(),
    employees: extras?.employees ?? [],
    cancelReason: cancelled?.reason ?? null,
  };
}

export async function getAppointments({ state, ...params }: AppointmentParams) {
  // The API still reports a simulated cancellation as scheduled.
  const response = await apiClient.get("/api/appointments", {
    params: { ...params, state: state === "CANCELLED" ? "SCHEDULED" : state },
  });
  const items = apiAppointmentSummarySchema
    .array()
    .parse(response.data)
    .map(withSchedule);
  return state ? items.filter((item) => item.state === state) : items;
}
export async function getAppointment(id: number) {
  const response = await apiClient.get(`/api/appointments/${id}`);
  return withSchedule(apiAppointmentSchema.parse(response.data));
}

/** The body the API accepts today: without the simulated agenda fields. */
function toApiPayload(data: AppointmentInput) {
  const payload: Partial<AppointmentInput> = {
    ...data,
    datetime: new Date(data.datetime).toISOString(),
  };
  delete payload.durationMinutes;
  delete payload.employeeIds;
  return payload;
}

/**
 * Rejects a start and duration outside the opening hours, on a closed day or
 * block, or above the dogs the salon takes at once. The backend will own this
 * rule; until then it runs here before every write that moves an appointment.
 */
async function assertAvailable(
  orgId: number,
  {
    datetime,
    durationMinutes,
    excludeId,
  }: { datetime: string; durationMinutes: number; excludeId?: number },
) {
  const start = new Date(datetime);
  const [settings, exceptions, appointments] = await Promise.all([
    getScheduleSettings(orgId),
    getScheduleExceptions(orgId),
    getAppointments({
      from: format(addDays(start, -1), "yyyy-MM-dd"),
      to: format(addDays(start, 1), "yyyy-MM-dd"),
    }),
  ]);
  const result = checkSlot({
    start,
    durationMinutes,
    settings,
    exceptions,
    appointments,
    excludeId,
  });
  if (!result.ok) throw new UserFacingError(result.message);
}

export async function saveAppointment(
  orgId: number,
  {
    id,
    data,
    employees,
  }: { id?: number; data: AppointmentInput; employees: AssignedEmployee[] },
) {
  await assertAvailable(orgId, {
    datetime: data.datetime,
    durationMinutes: data.durationMinutes,
    excludeId: id,
  });
  const response = await apiClient.request({
    method: id ? "PUT" : "POST",
    url: id ? `/api/appointments/${id}` : "/api/appointments",
    data: toApiPayload(data),
  });
  const saved = apiAppointmentSchema.parse(response.data);
  writeAppointmentExtras(saved.id, {
    durationMinutes: data.durationMinutes,
    employees,
    cancelled: null,
  });
  return withSchedule(saved);
}

export async function rescheduleAppointment(
  orgId: number,
  id: number,
  datetime: string,
) {
  const appointment = await getAppointment(id);
  await assertAvailable(orgId, {
    datetime,
    durationMinutes: appointment.durationMinutes,
    excludeId: id,
  });
  // PUT replaces the full record; retain current adjustments, service IDs and lock version.
  const data = appointmentInputSchema.parse({
    petId: appointment.petId,
    datetime,
    durationMinutes: appointment.durationMinutes,
    employeeIds: appointment.employees.map((employee) => employee.id),
    serviceIds: appointment.services.map((service) => service.id),
    grossPrice: appointment.grossPrice,
    maintenance: appointment.maintenance,
    paymentMethod: appointment.paymentMethod,
    info: appointment.info ?? "",
    discounts: appointment.discounts,
    surcharges: appointment.surcharges,
    version: appointment.version,
  });
  const response = await apiClient.put(
    `/api/appointments/${id}`,
    toApiPayload(data),
  );
  return withSchedule(apiAppointmentSchema.parse(response.data));
}

// Cancelling is simulated: the API has no cancelled state yet, so the
// appointment stays scheduled there and only this browser sees it cancelled.
export async function cancelAppointment(id: number, reason: string) {
  const appointment = await getAppointment(id);
  if (appointment.state !== "SCHEDULED")
    throw new UserFacingError("Solo se puede cancelar un turno agendado.");
  await simulateLatency();
  writeAppointmentExtras(id, {
    durationMinutes: appointment.durationMinutes,
    employees: appointment.employees,
    cancelled: { reason: reason.trim() || null, at: new Date().toISOString() },
  });
}

// Assigning staff is simulated too: the API does not store who attends yet.
export async function assignEmployees(
  id: number,
  employees: AssignedEmployee[],
) {
  const appointment = await getAppointment(id);
  if (appointment.state !== "SCHEDULED")
    throw new UserFacingError("Solo se asigna personal a un turno agendado.");
  await simulateLatency();
  writeAppointmentExtras(id, {
    durationMinutes: appointment.durationMinutes,
    employees,
    cancelled: null,
  });
}

/** Schedules a cancelled appointment again, if its time is still available. */
export async function restoreAppointment(orgId: number, id: number) {
  const appointment = await getAppointment(id);
  if (appointment.state !== "CANCELLED")
    throw new UserFacingError("El turno no está cancelado.");
  await assertAvailable(orgId, {
    datetime: appointment.datetime,
    durationMinutes: appointment.durationMinutes,
    excludeId: id,
  });
  writeAppointmentExtras(id, {
    durationMinutes: appointment.durationMinutes,
    employees: appointment.employees,
    cancelled: null,
  });
}

export async function deleteAppointment(id: number) {
  await apiClient.delete(`/api/appointments/${id}`);
  removeAppointmentExtras(id);
}
