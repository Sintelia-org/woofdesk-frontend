import { addDays, endOfMonth, format } from "date-fns";
import { localDate } from "@/features/shared/format";
import { apiClient } from "@/lib/http/client";
import { saleSchema, type NewSale } from "./schemas";

/** Sales between two organization-local days, inclusive, 62 days at most. */
export async function getSales(params: { from: string; to: string }) {
  const response = await apiClient.get("/api/sales", { params });
  return saleSchema.array().parse(response.data);
}

/**
 * Sales of a device-local month ("yyyy-MM"), newest first. The range is padded
 * and then filtered, like appointments, because the API reads the days in the
 * organization's timezone.
 */
export async function getMonthSales(month: string) {
  const start = new Date(month + "-01T12:00:00");
  const sales = await getSales({
    from: format(addDays(start, -2), "yyyy-MM-dd"),
    to: format(addDays(endOfMonth(start), 2), "yyyy-MM-dd"),
  });
  return sales.filter((sale) =>
    localDate(new Date(sale.soldAt)).startsWith(month),
  );
}

export async function createSale({ soldAt, ...data }: NewSale) {
  const response = await apiClient.post("/api/sales", {
    ...data,
    soldAt: soldAt ? new Date(soldAt).toISOString() : undefined,
  });
  return saleSchema.parse(response.data);
}

export async function deleteSale(id: number) {
  await apiClient.delete(`/api/sales/${id}`);
}
