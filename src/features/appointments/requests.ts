import { apiClient } from "@/lib/http/client";
import { pageSchema } from "@/features/shared/schemas";
import {
  appointmentInputSchema,
  appointmentSchema,
  appointmentSummarySchema,
  type AppointmentInput,
  type AppointmentState,
  type AppointmentSummary,
} from "./schemas";

export type AppointmentParams = {
  from: string;
  to: string;
  state?: AppointmentState;
  petId?: number;
  clientId?: number;
  maintenance?: boolean;
};

export async function getAppointments(params: AppointmentParams) {
  const response = await apiClient.get("/api/appointments", { params });
  return appointmentSummarySchema.array().parse(response.data);
}
export async function getAppointment(id: number) {
  const response = await apiClient.get(`/api/appointments/${id}`);
  return appointmentSchema.parse(response.data);
}

/**
 * The pet's latest completed appointment that already happened, leaving out
 * the one being edited. Only completed ones count: a past one that was never
 * closed may not have happened, and nothing was charged for it.
 */
export async function getLastVisit(
  petId: number,
  excludeId?: number,
): Promise<AppointmentSummary | null> {
  const now = new Date();
  // Newest first, so the first page nearly always has it; the rest are only
  // read when future or excluded appointments fill a page.
  for (let page = 0; ; page += 1) {
    const response = await apiClient.get(`/api/pets/${petId}/appointments`, {
      params: { state: "COMPLETED", page, size: 20 },
    });
    const { content, totalPages } = pageSchema(appointmentSummarySchema).parse(
      response.data,
    );
    const visit = content.find(
      (item) => item.id !== excludeId && new Date(item.datetime) < now,
    );
    if (visit || page + 1 >= totalPages) return visit ?? null;
  }
}

// The backend decides whether the time is available (409 with a `detail`
// written for the person); nothing here checks it first.
const toPayload = (data: AppointmentInput) => ({
  ...data,
  datetime: new Date(data.datetime).toISOString(),
});

export async function saveAppointment({
  id,
  data,
}: {
  id?: number;
  data: AppointmentInput;
}) {
  const response = await apiClient.request({
    method: id ? "PUT" : "POST",
    url: id ? `/api/appointments/${id}` : "/api/appointments",
    data: toPayload(data),
  });
  return appointmentSchema.parse(response.data);
}

export async function rescheduleAppointment(id: number, datetime: string) {
  const appointment = await getAppointment(id);
  // PUT replaces the full record; retain current adjustments, service IDs,
  // staff, duration and lock version.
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
  return saveAppointment({ id, data });
}

/** Replaces who attends the appointment; an empty list leaves nobody. */
export async function assignEmployees(id: number, employeeIds: number[]) {
  const response = await apiClient.put(`/api/appointments/${id}/employees`, {
    employeeIds,
  });
  return appointmentSchema.parse(response.data);
}

export async function cancelAppointment(id: number, reason: string) {
  const response = await apiClient.post(`/api/appointments/${id}/cancel`, {
    reason: reason.trim() || null,
  });
  return appointmentSchema.parse(response.data);
}

/** Schedules a cancelled appointment again, if its time is still available. */
export async function restoreAppointment(id: number) {
  const response = await apiClient.post(`/api/appointments/${id}/restore`);
  return appointmentSchema.parse(response.data);
}

export async function deleteAppointment(id: number) {
  await apiClient.delete(`/api/appointments/${id}`);
}
