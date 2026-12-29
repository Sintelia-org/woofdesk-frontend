import { apiClient } from "@/lib/http/client";
import { pageSchema, type ListParams } from "@/features/shared/schemas";
import { employeeOptionSchema, employeeSchema } from "./schemas";
export async function getEmployees(params: ListParams = {}) {
  const response = await apiClient.get("/api/employees", { params });
  return pageSchema(employeeSchema).parse(response.data);
}
/** Every active employee by name. Open to all roles, unlike /api/employees. */
export async function getEmployeeOptions() {
  const response = await apiClient.get("/api/employees/options");
  return employeeOptionSchema.array().parse(response.data);
}
export async function getEmployee(id: number) {
  const response = await apiClient.get(`/api/employees/${id}`);
  return employeeSchema.parse(response.data);
}
