"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarOffIcon,
  ClockIcon,
  MinusIcon,
  PlusIcon,
  TimerOffIcon,
  Trash2Icon,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Unset } from "@/components/grooming-marks";
import { AppearArticle, AppearGroup } from "@/components/appear";
import { InfoNote } from "@/components/banner";
import { MonthlyDatePicker } from "@/components/date";
import { ErrorInformer, ErrorState } from "@/components/error";
import { ErrorAlert, LoadableButton } from "@/components/forms";
import { SectionHeader } from "@/components/header";
import { LoadingSpinner } from "@/components/loading";
import { Input } from "@/components/shadcn/input";
import { localDate } from "@/features/shared/format";
import { useSession } from "@/features/session/session.client";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import {
  createScheduleException,
  deleteScheduleException,
  getSchedule,
  getScheduleExceptions,
  saveSchedule,
} from "./requests";
import {
  capacityLimits,
  defaultDurationPresets,
  formatDuration,
  scheduleExceptionInputSchema,
  scheduleSettingsSchema,
  weekdayLabels,
  type Schedule,
  type ScheduleException,
  type ScheduleExceptionInput,
  type ScheduleSettings,
} from "./schemas";

const chipClass = (active: boolean) =>
  cn(
    "min-h-9 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
    active
      ? "bg-neutral border-neutral text-neutral-content"
      : "border-secondary/40 hover:bg-secondary/10 bg-white",
  );
const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

export function SchedulePage() {
  const session = useSession();
  const orgId = session.data?.orgId;
  const isAdmin = session.data?.role === "ADMIN";
  const settingsQuery = useQuery({
    queryKey: ["schedule", orgId, "settings"],
    queryFn: getSchedule,
    enabled: Boolean(orgId) && isAdmin,
  });
  return (
    <AppearGroup className="flex h-full min-h-0 flex-col gap-6 overflow-y-auto pb-2">
      <SectionHeader
        title="Horarios"
        description="Cuándo atiende la peluquería y cuántos perros entran a la vez. Los turnos solo se agendan dentro de este horario."
      />
      {!isAdmin && session.data ? (
        <ErrorInformer message="Solo un administrador puede cambiar los horarios." />
      ) : (
        <>
          {settingsQuery.data && !settingsQuery.data.configured ? (
            <InfoNote className="max-w-3xl">
              Todavía no guardaste tus horarios: lo que ves es una sugerencia.
              Hasta que la guardes, los turnos se agendan a cualquier hora y sin
              límite de perros. Los días y horarios sin atención sí se respetan.
            </InfoNote>
          ) : null}
          <div className="grid max-w-6xl gap-4 xl:grid-cols-[3fr_2fr] xl:items-start">
            {settingsQuery.data && orgId ? (
              <WeekForm orgId={orgId} schedule={settingsQuery.data} />
            ) : settingsQuery.isError ? (
              <ErrorState
                error={settingsQuery.error}
                retry={() => void settingsQuery.refetch()}
              />
            ) : (
              <div className="border-base-300 bg-base-100 rounded-box flex min-h-60 items-center justify-center border">
                <LoadingSpinner aria-label="Cargando horarios" />
              </div>
            )}
            {orgId ? <Exceptions orgId={orgId} /> : null}
          </div>
        </>
      )}
    </AppearGroup>
  );
}

function WeekForm({
  orgId,
  schedule: { configured, ...settings },
}: {
  orgId: number;
  schedule: Schedule;
}) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isDirty },
  } = useForm<ScheduleSettings>({
    resolver: zodResolver(scheduleSettingsSchema),
    defaultValues: settings,
  });
  const days = watch("days");
  const capacity = watch("capacity");
  const duration = watch("defaultDurationMinutes");
  const openDays = days.filter((day) => day.open).length;
  const mutation = useMutation({
    mutationFn: saveSchedule,
    onSuccess: async ({ days, capacity, defaultDurationMinutes }) => {
      reset({ days, capacity, defaultDurationMinutes });
      await queryClient.invalidateQueries({ queryKey: ["schedule", orgId] });
      toast.success("Horarios guardados");
    },
  });
  return (
    <AppearArticle className="border-base-300 bg-base-100 rounded-box flex flex-col overflow-hidden border">
      <form
        noValidate
        className="modal-form flex flex-col"
        onSubmit={handleSubmit((data) => {
          if (!mutation.isPending) mutation.mutate(data);
        })}
      >
        <div className="border-base-300 border-b px-6 py-5">
          <h3 className="text-lg font-bold">¿Cuándo atienden?</h3>
          <p className="text-base-content/70 mt-1 text-sm text-balance">
            Marcá los días que abren y su horario. Fuera de este horario no se
            pueden agendar turnos.
          </p>
        </div>
        <ul className="divide-base-300 divide-y">
          {days.map((day, index) => {
            const name = weekdayLabels[day.weekday - 1];
            const error = errors.days?.[index]?.closesAt?.message;
            return (
              <li
                key={day.weekday}
                className={cn(
                  "flex flex-wrap items-center gap-x-5 gap-y-2 px-6 py-2.5",
                  day.open ? "bg-white" : "bg-base-200/40",
                )}
              >
                <label className="flex min-h-11 min-w-36 cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    className="toggle toggle-primary toggle-sm"
                    {...register(`days.${index}.open`)}
                  />
                  <span className="font-semibold">{name}</span>
                </label>
                {day.open ? (
                  <div className="flex flex-wrap items-center gap-2.5">
                    <Input
                      type="time"
                      aria-label={`El ${name.toLowerCase()} abre a las`}
                      className="w-32 tabular-nums"
                      {...register(`days.${index}.opensAt`)}
                    />
                    <span className="text-base-content/70 text-sm">a</span>
                    <Input
                      type="time"
                      aria-label={`El ${name.toLowerCase()} cierra a las`}
                      aria-invalid={Boolean(error)}
                      className="w-32 tabular-nums"
                      {...register(`days.${index}.closesAt`)}
                    />
                    {error ? (
                      <p role="alert" className="text-error w-full text-xs">
                        {error}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <span className="text-base-content/60 text-sm">Cerrado</span>
                )}
              </li>
            );
          })}
        </ul>
        <div className="border-base-300 grid gap-4 border-t p-6 sm:grid-cols-2">
          <section
            aria-labelledby="schedule-capacity"
            className="border-base-300 rounded-box flex flex-col gap-3.5 border bg-white p-4"
          >
            <div>
              <h4 id="schedule-capacity" className="font-bold">
                Perros al mismo tiempo
              </h4>
              <p className="text-base-content/70 mt-1 text-sm text-balance">
                Según tus mesas y bañeras. Ningún horario puede tener más turnos
                a la vez.
              </p>
            </div>
            <div
              role="group"
              aria-labelledby="schedule-capacity"
              className="flex items-center gap-3.5"
            >
              <button
                type="button"
                aria-label="Uno menos"
                disabled={capacity <= capacityLimits.min}
                className="btn btn-outline btn-square btn-sm size-11"
                onClick={() =>
                  setValue("capacity", capacity - 1, { shouldDirty: true })
                }
              >
                <MinusIcon aria-hidden="true" className="size-4" />
              </button>
              <output
                aria-live="polite"
                className="min-w-11 text-center text-3xl font-extrabold tabular-nums"
              >
                {capacity}
              </output>
              <button
                type="button"
                aria-label="Uno más"
                disabled={capacity >= capacityLimits.max}
                className="btn btn-outline btn-square btn-sm size-11"
                onClick={() =>
                  setValue("capacity", capacity + 1, { shouldDirty: true })
                }
              >
                <PlusIcon aria-hidden="true" className="size-4" />
              </button>
            </div>
          </section>
          <fieldset className="border-base-300 rounded-box flex min-w-0 flex-col gap-3.5 border bg-white p-4">
            <legend className="sr-only">Duración habitual de un turno</legend>
            <div aria-hidden="true">
              <p className="font-bold">Duración habitual de un turno</p>
              <p className="text-base-content/70 mt-1 text-sm text-balance">
                Es la duración con la que arranca cada turno nuevo. Después se
                ajusta turno por turno.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {defaultDurationPresets.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={duration === minutes}
                  className={chipClass(duration === minutes)}
                  onClick={() =>
                    setValue("defaultDurationMinutes", minutes, {
                      shouldDirty: true,
                    })
                  }
                >
                  {formatDuration(minutes)}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
        <footer className="border-base-300 flex flex-col gap-3 border-t px-6 py-4">
          <ErrorAlert
            message={
              mutation.isError ? getErrorMessage(mutation.error) : undefined
            }
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p
              className="text-base-content/70 text-sm italic"
              aria-live="polite"
            >
              {isDirty
                ? "Tenés cambios sin guardar."
                : !configured
                  ? "Horario sugerido, todavía sin guardar."
                  : `Abre ${plural(openDays, "día", "días")} por semana, con ${plural(capacity, "perro", "perros")} a la vez y turnos de ${formatDuration(duration)}.`}
            </p>
            <LoadableButton
              type="submit"
              className="btn-primary btn-sm min-w-36"
              isPending={mutation.isPending}
              // The suggestion can be saved as it is.
              disabled={configured && !isDirty}
            >
              Guardar horarios
            </LoadableButton>
          </div>
        </footer>
      </form>
    </AppearArticle>
  );
}

const longDay = (date: string) =>
  format(new Date(date + "T12:00:00"), "EEEE d 'de' MMMM", { locale: es });

function exceptionWhen(item: ScheduleException) {
  if (item.kind === "BLOCK")
    return `${longDay(item.date)}, de ${item.from} a ${item.to}`;
  return item.startsOn === item.endsOn
    ? `${longDay(item.startsOn)}, todo el día`
    : `Del ${longDay(item.startsOn)} al ${longDay(item.endsOn)}`;
}

function Exceptions({ orgId }: { orgId: number }) {
  const queryClient = useQueryClient();
  const today = localDate();
  // Without a range the API returns what is still ahead, today included.
  const exceptionsQuery = useQuery({
    queryKey: ["schedule", orgId, "exceptions", "upcoming"],
    queryFn: () => getScheduleExceptions(),
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ScheduleExceptionInput>({
    resolver: zodResolver(scheduleExceptionInputSchema),
    defaultValues: {
      allDay: true,
      startsOn: today,
      endsOn: today,
      from: "13:00",
      to: "18:00",
      reason: "",
    },
  });
  const allDay = watch("allDay");
  const startsOn = watch("startsOn");
  const endsOn = watch("endsOn");
  const createMutation = useMutation({
    mutationFn: createScheduleException,
    onSuccess: async () => {
      reset();
      await queryClient.invalidateQueries({
        queryKey: ["schedule", orgId, "exceptions"],
      });
      toast.success("Agregado a los días sin atención");
    },
  });
  const deleteMutation = useMutation({
    mutationFn: deleteScheduleException,
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: ["schedule", orgId, "exceptions"],
      }),
  });
  return (
    <AppearArticle className="border-base-300 bg-base-100 rounded-box flex flex-col overflow-hidden border">
      <div className="border-base-300 border-b px-6 py-5">
        <h3 className="text-lg font-bold">Días y horarios sin atención</h3>
        <p className="text-base-content/70 mt-1 text-sm text-balance">
          Feriados, vacaciones o un rato puntual en que no se toman turnos.
        </p>
      </div>
      <form
        noValidate
        className="modal-form border-base-300 flex flex-col gap-3 border-b px-6 py-5"
        onSubmit={handleSubmit((data) => {
          if (!createMutation.isPending) createMutation.mutate(data);
        })}
      >
        <label className="flex cursor-pointer items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            className="toggle toggle-primary toggle-sm"
            {...register("allDay")}
          />
          Todo el día
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
            {allDay ? "Desde" : "Día"}
            <MonthlyDatePicker
              className="w-full bg-white"
              value={startsOn}
              onChange={(value) => {
                setValue("startsOn", value);
                if (endsOn < value) setValue("endsOn", value);
              }}
            />
          </label>
          {allDay ? (
            <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
              Hasta
              <MonthlyDatePicker
                className="w-full bg-white"
                value={endsOn}
                aria-invalid={Boolean(errors.endsOn)}
                onChange={(value) =>
                  setValue("endsOn", value, { shouldValidate: true })
                }
              />
            </label>
          ) : (
            <div className="flex flex-col gap-1.5 text-sm font-medium">
              <span id="block-hours">Horario</span>
              <div
                role="group"
                aria-labelledby="block-hours"
                className="flex items-center gap-2"
              >
                <Input
                  type="time"
                  aria-label="Desde las"
                  className="tabular-nums"
                  {...register("from")}
                />
                <span className="text-base-content/70 font-normal">a</span>
                <Input
                  type="time"
                  aria-label="Hasta las"
                  aria-invalid={Boolean(errors.to)}
                  className="tabular-nums"
                  {...register("to")}
                />
              </div>
            </div>
          )}
        </div>
        {errors.endsOn || errors.to ? (
          <p role="alert" className="text-error text-xs">
            {errors.endsOn?.message ?? errors.to?.message}
          </p>
        ) : null}
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Motivo (opcional)
          <Input
            maxLength={150}
            placeholder="Por ejemplo: feriado, vacaciones, capacitación"
            aria-invalid={Boolean(errors.reason)}
            {...register("reason")}
          />
        </label>
        <ErrorAlert
          message={
            createMutation.isError
              ? getErrorMessage(createMutation.error)
              : undefined
          }
        />
        <LoadableButton
          type="submit"
          className="btn-outline btn-sm self-end"
          isPending={createMutation.isPending}
        >
          <PlusIcon aria-hidden="true" className="size-4" />
          Agregar
        </LoadableButton>
      </form>
      {deleteMutation.isError ? (
        <div className="px-6 pt-4">
          <ErrorAlert
            message={getErrorMessage(deleteMutation.error)}
            onClick={() => deleteMutation.reset()}
          />
        </div>
      ) : null}
      {exceptionsQuery.isPending ? (
        <div className="flex justify-center p-6">
          <LoadingSpinner aria-label="Cargando días sin atención" />
        </div>
      ) : exceptionsQuery.isError ? (
        <div className="p-6">
          <ErrorAlert message={getErrorMessage(exceptionsQuery.error)} />
        </div>
      ) : exceptionsQuery.data.length ? (
        <ul
          aria-label="Próximos días sin atención"
          className="divide-base-300 max-h-96 divide-y overflow-y-auto"
        >
          {exceptionsQuery.data.map((item) => {
            const Icon = item.kind === "BLOCK" ? TimerOffIcon : CalendarOffIcon;
            const deleting =
              deleteMutation.isPending && deleteMutation.variables === item.id;
            return (
              <li key={item.id} className="flex items-center gap-3 px-6 py-3">
                <span className="bg-primary/15 text-primary-ink rounded-field flex size-9 shrink-0 items-center justify-center">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold first-letter:uppercase">
                    {exceptionWhen(item)}
                  </p>
                  <p className="text-base-content/70 truncate text-xs">
                    {item.reason ?? <Unset>Sin motivo</Unset>}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Quitar ${exceptionWhen(item)}`}
                  disabled={deleteMutation.isPending}
                  className="btn btn-ghost btn-sm btn-square text-error"
                  onClick={() => deleteMutation.mutate(item.id)}
                >
                  {deleting ? (
                    <LoadingSpinner className="size-4" />
                  ) : (
                    <Trash2Icon aria-hidden="true" className="size-4" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-base-content/70 flex items-center gap-2 px-6 py-5 text-sm">
          <ClockIcon aria-hidden="true" className="size-4" />
          No hay días ni horarios sin atención por delante.
        </p>
      )}
    </AppearArticle>
  );
}
