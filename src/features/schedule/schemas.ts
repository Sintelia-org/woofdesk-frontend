import { z } from "zod";

const timeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Ingresá una hora válida");
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Ingresá una fecha válida");

/** ISO weekdays: index 0 is Monday (1) and index 6 is Sunday (7). */
export const weekdayLabels = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
] as const;

// Hours are wall-clock times of the salon ("de 9 a 18"), not instants.
export const businessDaySchema = z
  .object({
    weekday: z.number().int().min(1).max(7),
    open: z.boolean(),
    opensAt: timeSchema,
    closesAt: timeSchema,
  })
  .refine((day) => !day.open || day.closesAt > day.opensAt, {
    path: ["closesAt"],
    message: "Tiene que cerrar después de abrir",
  });
export type BusinessDay = z.infer<typeof businessDaySchema>;

export const capacityLimits = { min: 1, max: 12 } as const;
export const scheduleSettingsSchema = z.object({
  days: z.array(businessDaySchema).length(7),
  capacity: z.number().int().min(capacityLimits.min).max(capacityLimits.max),
  defaultDurationMinutes: z.number().int().min(15).max(480),
});
export type ScheduleSettings = z.infer<typeof scheduleSettingsSchema>;
/**
 * The saved settings, or a suggestion while `configured` is false: until an
 * ADMIN saves them, hours and capacity do not restrict anything.
 */
export const scheduleSchema = scheduleSettingsSchema.extend({
  configured: z.boolean(),
});
export type Schedule = z.infer<typeof scheduleSchema>;

/** Whole days without service, inclusive: holidays, vacations. */
export const scheduleClosureSchema = z.object({
  id: z.number(),
  kind: z.literal("CLOSURE"),
  startsOn: dateSchema,
  endsOn: dateSchema,
  reason: z.string().nullable(),
});
/** A time range of one day without service. */
export const scheduleBlockSchema = z.object({
  id: z.number(),
  kind: z.literal("BLOCK"),
  date: dateSchema,
  from: timeSchema,
  to: timeSchema,
  reason: z.string().nullable(),
});
export const scheduleExceptionSchema = z.discriminatedUnion("kind", [
  scheduleClosureSchema,
  scheduleBlockSchema,
]);
export type ScheduleClosure = z.infer<typeof scheduleClosureSchema>;
export type ScheduleBlock = z.infer<typeof scheduleBlockSchema>;
export type ScheduleException = z.infer<typeof scheduleExceptionSchema>;

export const scheduleExceptionInputSchema = z
  .object({
    allDay: z.boolean(),
    startsOn: dateSchema,
    endsOn: dateSchema,
    from: timeSchema,
    to: timeSchema,
    reason: z.string().trim().max(150, "Máximo 150 caracteres"),
  })
  .superRefine((input, ctx) => {
    if (input.allDay && input.endsOn < input.startsOn)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsOn"],
        message: "Tiene que ser igual o posterior al primer día",
      });
    if (!input.allDay && input.to <= input.from)
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["to"],
        message: "Tiene que terminar después de empezar",
      });
  });
export type ScheduleExceptionInput = z.infer<
  typeof scheduleExceptionInputSchema
>;

/** Quick picks for an appointment's length; any other value is typed in minutes. */
export const durationPresets = [30, 60, 90, 120, 180] as const;
export const defaultDurationPresets = [30, 60, 90, 120] as const;

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
