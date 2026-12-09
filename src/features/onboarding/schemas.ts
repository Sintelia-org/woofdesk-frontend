import { z } from "zod";
import { onboardingStatusSchema } from "@/features/session/session.common";

// POST /api/auth/register: the person's own account. The salon itself is
// created afterwards, in step 1 of the onboarding.
export const registerInputSchema = z.object({
  name: z.string().trim().min(1, "Ingresá tu nombre").max(100),
  email: z
    .string()
    .trim()
    .email("Ingresá un correo válido")
    .max(150, "Máximo 150 caracteres"),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(72, "Máximo 72 caracteres"),
});
export type RegisterInput = z.infer<typeof registerInputSchema>;

// POST /api/organization (step 1) and PUT /api/organization.
export const organizationInputSchema = z.object({
  name: z.string().trim().min(1, "Ingresá el nombre del local").max(150),
  timezone: z.string().trim().min(1, "Elegí una zona horaria").max(64),
});
export type OrganizationInput = z.infer<typeof organizationInputSchema>;

export const organizationSchema = z.object({
  id: z.number(),
  name: z.string(),
  timezone: z.string(),
});
export type Organization = z.infer<typeof organizationSchema>;

export const organizationSetupSchema = z.object({
  organization: organizationSchema,
  onboarding: onboardingStatusSchema,
});
