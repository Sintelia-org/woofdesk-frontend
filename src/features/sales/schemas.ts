import { z } from "zod";
import { paymentMethodSchema } from "@/features/appointments/schemas";

export const saleSchema = z.object({
  id: z.number(),
  soldAt: z.string().datetime({ offset: true }),
  description: z.string(),
  amount: z.number(),
  paymentMethod: paymentMethodSchema.nullable(),
  createdBy: z.string(),
});
export type Sale = z.infer<typeof saleSchema>;

export const saleInputSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Ingresá qué se vendió")
    .max(150, "Máximo 150 caracteres"),
  amount: z
    .number({ invalid_type_error: "Ingresá el monto" })
    .min(0.01, "El monto debe ser mayor a cero")
    .max(9999999999.99)
    .multipleOf(0.01),
  paymentMethod: paymentMethodSchema.nullable(),
  /** Device-local "yyyy-MM-ddTHH:mm". */
  soldAt: z
    .string()
    .refine((v) => !Number.isNaN(new Date(v).getTime()), "Fecha no válida"),
});
export type SaleInput = z.infer<typeof saleInputSchema>;
/** Without `soldAt` the server uses the current time. */
export type NewSale = Omit<SaleInput, "soldAt"> & { soldAt?: string };
