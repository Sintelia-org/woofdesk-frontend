import { apiClient } from "@/lib/http/client";
import {
  loginResponseSchema,
  onboardingStatusSchema,
} from "@/features/session/session.common";
import {
  organizationSchema,
  organizationSetupSchema,
  type OrganizationInput,
  type RegisterInput,
} from "./schemas";

/** Creates the account and signs in: the response sets the session cookies. */
export async function register(data: RegisterInput) {
  const response = await apiClient.post("/api/auth/register", data);
  return loginResponseSchema.parse(response.data);
}

export async function getOrganization() {
  const response = await apiClient.get("/api/organization");
  return organizationSchema.parse(response.data);
}

/** Step 1: only once; afterwards the backend answers 409. */
export async function createOrganization(data: OrganizationInput) {
  const response = await apiClient.post("/api/organization", data);
  return organizationSetupSchema.parse(response.data);
}

export async function updateOrganization(data: OrganizationInput) {
  const response = await apiClient.put("/api/organization", data);
  return organizationSchema.parse(response.data);
}

/** Marks an optional step as done. Skipping it is the same call. */
export async function completeOnboardingStep(key: string) {
  const response = await apiClient.post(
    `/api/onboarding/steps/${encodeURIComponent(key)}`,
  );
  return onboardingStatusSchema.parse(response.data);
}

export async function skipAllOnboardingSteps() {
  const response = await apiClient.post("/api/onboarding/skip-all");
  return onboardingStatusSchema.parse(response.data);
}
