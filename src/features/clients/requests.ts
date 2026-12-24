import { apiClient } from "@/lib/http/client";
import { pageSchema, type ListParams } from "@/features/shared/schemas";
import { clientSchema } from "./schemas";
export async function getClients(params: ListParams = {}) {
  const response = await apiClient.get("/api/clients", { params });
  return pageSchema(clientSchema).parse(response.data);
}
/** Active and inactive totals, read from two one-row pages. */
export async function getClientCounts() {
  const [active, inactive] = await Promise.all([
    getClients({ page: 0, size: 1, active: true }),
    getClients({ page: 0, size: 1, active: false }),
  ]);
  return { active: active.totalElements, inactive: inactive.totalElements };
}
export async function getClient(id: number) {
  const response = await apiClient.get(`/api/clients/${id}`);
  return clientSchema.parse(response.data);
}
