"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/http/client";
import { isNetworkError } from "@/lib/query";
import type { ServerError } from "@/lib/types";
import { whoamiSchema } from "./session.common";
export async function getSession() {
  const response = await apiClient.get("/api/auth/me");
  return whoamiSchema.parse(response.data);
}
export function useSession() {
  return useQuery<Awaited<ReturnType<typeof getSession>>, ServerError>({
    queryKey: ["session"],
    queryFn: getSession,
    // The API can still be starting when the app loads: network errors retry
    // for about 15 s (the query stays pending, so the loading screen shows).
    // A real answer (401, 403, 5xx, bad data) is final.
    retry: (failureCount, error) => isNetworkError(error) && failureCount < 4,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    // Still unreachable afterwards: keep checking, so the login page moves on
    // by itself once the API is back.
    refetchInterval: (query) =>
      isNetworkError(query.state.error) ? 5000 : false,
    staleTime: 30_000,
  });
}
export function useLogout() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation<void, ServerError, void>({
    mutationFn: async () => {
      await apiClient.post("/api/auth/logout");
    },
    onSuccess: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });
}
