import { apiClient } from "@/lib/http/client";
import { pageSchema, type ListParams } from "@/features/shared/schemas";
import { petSchema, type Pet } from "./schemas";

type PetSize = NonNullable<Pet["size"]>;
export async function getPets(params: ListParams = {}) {
  const response = await apiClient.get("/api/pets", { params });
  return pageSchema(petSchema).parse(response.data);
}
// The API's largest page.
const SUMMARY_PAGE_SIZE = 100;

/**
 * Active pets by size plus the inactive total. The API has no per-size
 * totals, so this walks every active pet a page at a time: fine for a salon's
 * roster, but a backend stats endpoint should replace it if rosters reach the
 * thousands.
 */
export async function getPetsSummary() {
  const [first, inactive] = await Promise.all([
    getPets({ page: 0, size: SUMMARY_PAGE_SIZE, active: true }),
    getPets({ page: 0, size: 1, active: false }),
  ]);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.totalPages - 1, 0) }, (_, index) =>
      getPets({ page: index + 1, size: SUMMARY_PAGE_SIZE, active: true }),
    ),
  );
  const bySize: Record<PetSize | "UNKNOWN", number> = {
    SMALL: 0,
    MEDIUM: 0,
    LARGE: 0,
    GIANT: 0,
    UNKNOWN: 0,
  };
  for (const pet of [first, ...rest].flatMap((page) => page.content)) {
    bySize[pet.size ?? "UNKNOWN"] += 1;
  }
  return {
    active: first.totalElements,
    inactive: inactive.totalElements,
    bySize,
  };
}
export async function getPet(id: number) {
  const response = await apiClient.get(`/api/pets/${id}`);
  return petSchema.parse(response.data);
}
