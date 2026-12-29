import { apiClient } from "@/lib/http/client";
import { pageSchema, type ListParams } from "@/features/shared/schemas";
import { clientSchema, clientsSummarySchema } from "./schemas";
export async function getClients(params: ListParams = {}) {
  const response = await apiClient.get("/api/clients", { params });
  return pageSchema(clientSchema).parse(response.data);
}
/** Active and inactive totals of the whole organization. */
export async function getClientsSummary() {
  const response = await apiClient.get("/api/clients/summary");
  return clientsSummarySchema.parse(response.data);
}
export async function getClient(id: number) {
  const response = await apiClient.get(`/api/clients/${id}`);
  return clientSchema.parse(response.data);
}
