import axios from "axios";
import { redirect } from "next/navigation";
import { z } from "zod";
import { isNetworkError } from "@/lib/query";
// The backend's OnboardingStatus record. `organizationCreated` is step 1;
// until it is true the API answers 403 ORGANIZATION_REQUIRED to almost
// everything. `steps` are the optional ones, in order.
export const onboardingStatusSchema = z.object({
  organizationCreated: z.boolean(),
  steps: z.array(
    z.object({ key: z.string(), name: z.string(), done: z.boolean() }),
  ),
});
export type OnboardingStatus = z.infer<typeof onboardingStatusSchema>;
// GET /api/auth/me, as returned by the backend's MeResponse record.
const meResponseSchema = z.object({
  user: z.object({
    id: z.number().int().positive(),
    name: z.string(),
    email: z.string(),
  }),
  organization: z.object({
    id: z.number().int().positive(),
    name: z.string(),
  }),
  role: z.object({
    id: z.number().int().positive(),
    name: z.enum(["ADMIN", "RECEPTIONIST", "GROOMER"]),
  }),
  // Only for ADMIN; null for the other roles.
  onboarding: onboardingStatusSchema.nullish(),
});
// Flattened for the UI so session consumers keep reading orgId, role, etc.
export const whoamiSchema = meResponseSchema.transform(
  ({ user, organization, role, onboarding }) => ({
    userId: user.id,
    userName: user.name,
    email: user.email,
    orgId: organization.id,
    orgName: organization.name,
    role: role.name,
    onboarding: onboarding ?? null,
  }),
);
/** A self-registered admin who still has to create the organization. */
export function needsOrganization(session: {
  onboarding: OnboardingStatus | null;
}) {
  return session.onboarding?.organizationCreated === false;
}
/**
 * /me said there is no session (401), or the API could not be reached after
 * the retries and there is no session loaded yet. Either way the person
 * cannot go on, so they go to the login, which keeps checking and moves on
 * once the API answers. A network blip with a session already loaded keeps
 * the person where they are.
 */
export function goesToLogin(error: unknown, hasSession: boolean) {
  if (axios.isAxiosError(error) && error.response?.status === 401) return true;
  return !hasSession && isNetworkError(error);
}
/** Where a signed-in person lands: the onboarding until the salon exists. */
export function homeHref(session: WhoamI) {
  const org = encodeURIComponent(String(session.orgId));
  return needsOrganization(session)
    ? `/${org}/onboarding`
    : `/${org}/dashboard`;
}
export type WhoamI = z.output<typeof whoamiSchema>;
export const loginResponseSchema = z.object({
  expiresAt: z.string(),
  user: z.object({
    id: z.number(),
    name: z.string(),
    email: z.string(),
    role: z.string(),
    orgId: z.number(),
    orgName: z.string(),
  }),
});
export function redirectToHome() {
  return redirect("/");
}
export function redirectToLogin() {
  return redirect("/login");
}
export function redirectToDashboard(org: string | number) {
  return redirect(`/${encodeURIComponent(String(org))}/dashboard`);
}
