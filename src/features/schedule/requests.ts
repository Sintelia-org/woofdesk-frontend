import { apiClient } from "@/lib/http/client";
import {
  scheduleExceptionInputSchema,
  scheduleExceptionSchema,
  scheduleSchema,
  scheduleSettingsSchema,
  type ScheduleExceptionInput,
  type ScheduleSettings,
} from "./schemas";

export async function getSchedule() {
  const response = await apiClient.get("/api/schedule");
  return scheduleSchema.parse(response.data);
}

export async function saveSchedule(input: ScheduleSettings) {
  const response = await apiClient.put(
    "/api/schedule",
    scheduleSettingsSchema.parse(input),
  );
  return scheduleSchema.parse(response.data);
}

/**
 * Closures and blocks that touch the range (calendar days, inclusive). Without
 * `from` the API starts today, so views that show past days must send it.
 */
export async function getScheduleExceptions(
  params: { from?: string; to?: string } = {},
) {
  const response = await apiClient.get("/api/schedule/exceptions", { params });
  return scheduleExceptionSchema.array().parse(response.data);
}

export async function createScheduleException(input: ScheduleExceptionInput) {
  const response = await apiClient.post(
    "/api/schedule/exceptions",
    scheduleExceptionInputSchema.parse(input),
  );
  return scheduleExceptionSchema.parse(response.data);
}

export async function deleteScheduleException(id: number) {
  await apiClient.delete(`/api/schedule/exceptions/${id}`);
}
