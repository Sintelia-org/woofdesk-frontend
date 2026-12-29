"use client";
import { Unset } from "@/components/grooming-marks";
import { FormDateTimePicker } from "@/components/date";
import { FormSelect, SelectInput } from "@/components/select-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFieldArray, useForm } from "react-hook-form";
import { useState, type ReactNode } from "react";
import { addDays, format } from "date-fns";
import {
  BadgePercentIcon,
  BadgePlusIcon,
  CalendarClockIcon,
  CalendarDaysIcon,
  CalendarXIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleXIcon,
  ClockIcon,
  HistoryIcon,
  HourglassIcon,
  NotebookPenIcon,
  PlusIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ScissorsIcon,
  Trash2Icon,
  UserRoundIcon,
  UsersRoundIcon,
  WalletIcon,
  type LucideIcon,
} from "lucide-react";
import {
  DetailChip,
  DetailFact,
  DetailNote,
  DetailServices,
  DetailTitle,
} from "@/components/detail";
import { toast } from "sonner";
import {
  Modal,
  AlertWithMutationModal,
  ModalSummary,
} from "@/components/modal";
import { InfoNote } from "@/components/banner";
import type { DialogTypes } from "@/components/shadcn/dialog";
import { Field } from "@/components/shadcn/field";
import { Input } from "@/components/shadcn/input";
import { FormMoneyInput } from "@/components/money-input";
import { Textarea } from "@/components/shadcn/textarea";
import { RecordSelect } from "@/components/record-select";
import { ErrorAlert } from "@/components/forms";
import { LoadingSpinner } from "@/components/loading";
import { FormActions } from "./form-actions";
import {
  appointmentInputSchema,
  paymentLabels,
  paymentMethodSchema,
  stateLabels,
  type Appointment,
  type AppointmentInput,
  type AppointmentState,
  type AppointmentSummary,
} from "@/features/appointments/schemas";
import {
  cancelAppointment,
  deleteAppointment,
  getAppointment,
  getAppointments,
  getLastVisit,
  restoreAppointment,
  saveAppointment,
} from "@/features/appointments/requests";
import { getEmployeeOptions } from "@/features/employees/requests";
import { checkSlot } from "@/features/schedule/availability";
import {
  getSchedule,
  getScheduleExceptions,
} from "@/features/schedule/requests";
import { durationPresets, formatDuration } from "@/features/schedule/schemas";
import { getServices } from "@/features/services/requests";
import { getPet, getPets } from "@/features/pets/requests";
import { sizeLabels, speciesLabels, type Pet } from "@/features/pets/schemas";
import { money, appointmentDate, roleLabels } from "@/features/shared/format";
import { useSession } from "@/features/session/session.client";
import { cn } from "@/lib/cn";
import { apiClient } from "@/lib/http/client";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";

async function loadPets(search: string, page: number) {
  const result = await getPets({ search, page, size: 20, active: true });
  return {
    options: result.content.map((pet) => ({
      id: pet.id,
      label: `${pet.name} (${pet.clientName})`,
    })),
    total: result.totalElements,
  };
}
function toLocalInput(datetime: string) {
  const date = new Date(datetime);
  const adjusted = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return adjusted.toISOString().slice(0, 16);
}
export function CreateAppointmentModal({
  isOpen,
  onClose,
  initialDatetime,
  initialDuration,
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialDatetime?: string;
  /** Minutes; defaults to the salon's usual duration. */
  initialDuration?: number;
  /** Runs after the appointment is saved, before the modal closes. */
  onCreated?: () => void;
}) {
  const orgId = useSession().data?.orgId;
  // A new appointment starts with the salon's usual duration.
  const settingsQuery = useQuery({
    queryKey: ["schedule", orgId, "settings"],
    queryFn: getSchedule,
    enabled: Boolean(orgId),
  });
  if (settingsQuery.data)
    return (
      <AppointmentForm
        isOpen={isOpen}
        onClose={onClose}
        initialDatetime={initialDatetime}
        defaultDuration={
          initialDuration ?? settingsQuery.data.defaultDurationMinutes
        }
        onCreated={onCreated}
      />
    );
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Agregar turno">
      {settingsQuery.isError ? (
        <ErrorAlert message={getErrorMessage(settingsQuery.error)} />
      ) : (
        <LoadingSpinner aria-label="Preparando el turno" />
      )}
    </Modal>
  );
}
export function UpdateAppointmentModal({
  id,
  isOpen,
  onClose,
}: {
  id: number;
  isOpen: boolean;
  onClose: () => void;
}) {
  const session = useSession();
  const appointmentQuery = useQuery<
    Awaited<ReturnType<typeof getAppointment>>,
    ServerError
  >({
    queryKey: ["appointments", session.data?.orgId, "detail", id],
    queryFn: () => getAppointment(id),
    retry: false,
    refetchOnWindowFocus: false,
  });
  if (appointmentQuery.data)
    return (
      <AppointmentForm
        key={`${id}-${appointmentQuery.data.version}`}
        appointment={appointmentQuery.data}
        isOpen={isOpen}
        onClose={onClose}
      />
    );
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Editar turno">
      {appointmentQuery.isPending ? (
        <LoadingSpinner aria-label="Cargando turno" />
      ) : (
        <ErrorAlert message={getErrorMessage(appointmentQuery.error)} />
      )}
    </Modal>
  );
}
function AppointmentForm({
  appointment,
  isOpen,
  onClose,
  initialDatetime,
  defaultDuration = 60,
  onCreated,
}: {
  appointment?: Appointment;
  initialDatetime?: string;
  defaultDuration?: number;
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
  const orgId = session.data?.orgId;
  const isAdmin = session.data?.role === "ADMIN";
  const employeesQuery = useQuery<
    Awaited<ReturnType<typeof getEmployeeOptions>>,
    ServerError
  >({
    queryKey: ["employees", orgId, "options"],
    queryFn: getEmployeeOptions,
    enabled: Boolean(orgId),
    retry: false,
  });
  const assigned = appointment?.employees ?? [];
  const staff: { id: number; name: string; detail?: string }[] = [
    ...(employeesQuery.data?.map((employee) => ({
      id: employee.id,
      name: employee.name,
      detail: roleLabels[employee.role] ?? employee.role,
    })) ?? []),
    // Someone assigned before being deactivated stays visible and removable.
    ...assigned
      .filter(
        (employee) =>
          !employeesQuery.data?.some((item) => item.id === employee.id),
      )
      .map((employee) => ({
        ...employee,
        detail: employeesQuery.data ? "Inactivo" : undefined,
      })),
  ];
  const servicesQuery = useQuery<
    Awaited<ReturnType<typeof getServices>>,
    ServerError
  >({
    queryKey: ["services", session.data?.orgId, "all"],
    queryFn: () => getServices(),
    retry: false,
  });
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<AppointmentInput>({
    resolver: zodResolver(appointmentInputSchema),
    defaultValues: {
      petId: appointment?.petId ?? 0,
      datetime: appointment
        ? toLocalInput(appointment.datetime)
        : (initialDatetime ?? ""),
      durationMinutes: appointment?.durationMinutes ?? defaultDuration,
      employeeIds: assigned.map((employee) => employee.id),
      serviceIds: appointment?.services.map((s) => s.id) ?? [],
      grossPrice: appointment?.grossPrice ?? 0,
      maintenance: appointment?.maintenance ?? false,
      paymentMethod: appointment?.paymentMethod ?? null,
      info: appointment?.info ?? "",
      discounts: appointment?.discounts ?? [],
      surcharges: appointment?.surcharges ?? [],
      version: appointment?.version,
    },
  });
  const discounts = useFieldArray({
    control,
    name: "discounts",
    keyName: "formKey",
  });
  const surcharges = useFieldArray({
    control,
    name: "surcharges",
    keyName: "formKey",
  });
  const selectedServices = watch("serviceIds");
  const selectedStaff = watch("employeeIds");
  const duration = watch("durationMinutes");
  const datetime = watch("datetime");
  const gross = watch("grossPrice");
  const discountValues = watch("discounts");
  const surchargeValues = watch("surcharges");
  const discountTotal = discountValues.reduce(
    (sum, d) => sum + (d.amount || 0),
    0,
  );
  const surchargeTotal = surchargeValues.reduce(
    (sum, s) => sum + (s.amount || 0),
    0,
  );
  const net = Number(gross || 0) - discountTotal + surchargeTotal;
  const petId = watch("petId");
  const petQuery = useQuery<Awaited<ReturnType<typeof getPet>>, ServerError>({
    queryKey: ["pets", orgId, "detail", petId],
    queryFn: () => getPet(petId),
    enabled: Boolean(orgId) && petId > 0,
    retry: false,
  });
  const lastVisitQuery = useQuery<
    Awaited<ReturnType<typeof getLastVisit>>,
    ServerError
  >({
    queryKey: [
      "appointments",
      orgId,
      "last-visit",
      petId,
      appointment?.id ?? null,
    ],
    queryFn: () => getLastVisit(petId, appointment?.id),
    enabled: Boolean(orgId) && petId > 0,
    retry: false,
  });
  const lastVisit = lastVisitQuery.data ?? undefined;
  const mutation = useMutation<Appointment, ServerError, AppointmentInput>({
    mutationFn: (data) =>
      saveAppointment({
        id: appointment?.id,
        // The field drops the seconds; an untouched start keeps its exact
        // instant so the backend does not take it as a reschedule.
        data:
          appointment && data.datetime === toLocalInput(appointment.datetime)
            ? { ...data, datetime: appointment.datetime }
            : data,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["appointments", session.data?.orgId],
      });
      toast.success(appointment ? "Cambios guardados" : "Turno agregado");
      if (!appointment) onCreated?.();
      onClose();
    },
  });
  // Only scheduled appointments are editable; the others are reopened first.
  const locked = Boolean(appointment && appointment.state !== "SCHEDULED");
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      locked={mutation.isPending}
      title={appointment ? "Editar turno" : "Agregar turno"}
      className="max-w-5xl"
      footer={
        <fieldset
          disabled={locked || servicesQuery.isError || servicesQuery.isPending}
          className="col-span-full"
        >
          <FormActions
            form="appointment-form"
            label={appointment ? "Guardar cambios" : "Agregar turno"}
            pending={mutation.isPending}
            error={mutation.error}
            onClose={onClose}
          />
        </fieldset>
      }
    >
      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <form
          id="appointment-form"
          className="modal-form flex min-w-0 flex-1 flex-col gap-4"
          noValidate
          onSubmit={handleSubmit((data) => {
            if (!mutation.isPending) mutation.mutate(data);
          })}
        >
          {locked ? (
            <div className="bg-warning/10 text-warning col-span-full rounded-xl p-3 text-sm">
              El turno está{" "}
              {appointment?.state === "CANCELLED" ? "cancelado" : "completado"}.
              Un administrador debe volver a agendarlo antes de editar.
            </div>
          ) : null}
          <RecordSelect
            id="appointment-pet"
            label="Mascota"
            required
            entityName="mascotas"
            queryKey={["pets", session.data?.orgId, "picker"]}
            loadOptions={loadPets}
            value={watch("petId") || null}
            selectedLabel={
              appointment
                ? `${appointment.petName} (${appointment.clientName})`
                : undefined
            }
            onChange={(id) =>
              setValue("petId", id ?? 0, { shouldValidate: true })
            }
            error={errors.petId?.message}
          />
          {petId > 0 ? (
            <PetHint
              pet={petQuery.data}
              petError={petQuery.isError}
              lastVisit={lastVisit}
              historyLoaded={lastVisitQuery.isSuccess}
              historyError={lastVisitQuery.isError}
            />
          ) : null}
          <Field
            htmlFor="appointment-datetime"
            label="Fecha y hora"
            required
            error={errors.datetime?.message}
          >
            <FormDateTimePicker
              id="appointment-datetime"
              control={control}
              name="datetime"
            />
          </Field>
          <fieldset className="col-span-full flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              Duración
              <span aria-hidden="true" className="text-error ml-1">
                *
              </span>
            </legend>
            <div className="flex flex-wrap items-center gap-2">
              {durationPresets.map((minutes) => (
                <button
                  key={minutes}
                  type="button"
                  aria-pressed={duration === minutes}
                  className={cn(
                    "min-h-9 rounded-lg border px-3.5 text-sm font-semibold transition-colors",
                    duration === minutes
                      ? "bg-neutral border-neutral text-neutral-content"
                      : "border-secondary/40 hover:bg-secondary/10 bg-white",
                  )}
                  onClick={() =>
                    setValue("durationMinutes", minutes, {
                      shouldValidate: true,
                    })
                  }
                >
                  {formatDuration(minutes)}
                </button>
              ))}
              <label className="text-base-content/70 flex items-center gap-2 text-sm">
                Otra
                <Input
                  type="number"
                  inputMode="numeric"
                  min={15}
                  max={720}
                  step={5}
                  className="w-20 tabular-nums"
                  aria-label="Duración en minutos"
                  aria-invalid={Boolean(errors.durationMinutes)}
                  {...register("durationMinutes", { valueAsNumber: true })}
                />
                min
              </label>
            </div>
            {errors.durationMinutes ? (
              <p role="alert" className="text-error text-xs">
                {errors.durationMinutes.message}
              </p>
            ) : null}
            <AvailabilityHint
              datetime={datetime}
              durationMinutes={duration}
              appointment={appointment}
            />
          </fieldset>
          <fieldset className="col-span-full flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">Servicios *</legend>
            {servicesQuery.isPending ? (
              <LoadingSpinner className="size-5" />
            ) : servicesQuery.isError ? (
              <ErrorAlert message={getErrorMessage(servicesQuery.error)} />
            ) : (
              <div className="flex flex-wrap gap-2">
                {servicesQuery.data?.map((service) => (
                  <label
                    key={service.id}
                    className="border-secondary/30 flex cursor-pointer items-center gap-2 rounded-lg border bg-white px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs checkbox-primary"
                      checked={selectedServices.includes(service.id)}
                      onChange={(e) =>
                        setValue(
                          "serviceIds",
                          e.target.checked
                            ? [...selectedServices, service.id]
                            : selectedServices.filter(
                                (id) => id !== service.id,
                              ),
                          { shouldValidate: true },
                        )
                      }
                    />
                    {service.name}
                  </label>
                ))}
              </div>
            )}
            {servicesQuery.data?.length === 0 ? (
              <p className="text-base-content/60 text-sm">
                Un administrador debe agregar servicios al catálogo.
              </p>
            ) : null}
            {errors.serviceIds ? (
              <p className="text-error text-xs">{errors.serviceIds.message}</p>
            ) : null}
          </fieldset>
          <fieldset className="col-span-full flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium">
              Quién lo atiende
            </legend>
            {employeesQuery.isError ? (
              <ErrorAlert
                message={`No se pudo cargar el personal. ${getErrorMessage(employeesQuery.error)}`}
              />
            ) : null}
            {employeesQuery.isPending ? (
              <LoadingSpinner
                aria-label="Cargando personal"
                className="size-5"
              />
            ) : staff.length ? (
              <div className="flex flex-wrap gap-2">
                {staff.map((employee) => (
                  <label
                    key={employee.id}
                    className="border-secondary/30 flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm"
                  >
                    <input
                      type="checkbox"
                      className="checkbox checkbox-xs checkbox-primary"
                      checked={selectedStaff.includes(employee.id)}
                      onChange={(event) =>
                        setValue(
                          "employeeIds",
                          event.target.checked
                            ? [...selectedStaff, employee.id]
                            : selectedStaff.filter((id) => id !== employee.id),
                        )
                      }
                    />
                    {employee.name}
                    {employee.detail ? (
                      <span className="text-base-content/60 text-xs">
                        {employee.detail}
                      </span>
                    ) : null}
                  </label>
                ))}
              </div>
            ) : employeesQuery.isSuccess ? (
              <p className="text-base-content/60 text-sm">
                {isAdmin
                  ? "Todavía no hay personal activo. Sumalo en Configuración › Personal."
                  : "Todavía no hay personal activo. Un administrador puede sumarlo."}
              </p>
            ) : null}
          </fieldset>

          <div className="flex w-full items-start gap-4">
            <div className="flex flex-col gap-1.5">
              <Field
                htmlFor="appointment-price"
                label="Precio bruto"
                required
                error={errors.grossPrice?.message}
              >
                <FormMoneyInput
                  id="appointment-price"
                  control={control}
                  name="grossPrice"
                />
              </Field>
              {lastVisit ? (
                <p className="text-base-content/70 text-xs">
                  La última vez se cobró{" "}
                  <strong className="text-base-content tabular-nums">
                    {money(lastVisit.netPrice)}
                  </strong>
                  .
                </p>
              ) : null}
            </div>
            <Field
              htmlFor="appointment-payment"
              className="w-full"
              label="Forma de pago"
            >
              <FormSelect
                id="appointment-payment"
                control={control}
                name="paymentMethod"
                parseValue={(value) => value || null}
                options={[
                  { value: "", label: "Sin registrar" },
                  ...Object.entries(paymentLabels).map(([value, label]) => ({
                    value,
                    label,
                  })),
                ]}
              />
            </Field>
          </div>
          <label className="col-span-full flex items-center gap-3 text-sm">
            <input
              type="checkbox"
              className="checkbox checkbox-sm checkbox-primary"
              {...register("maintenance")}
            />
            Turno de mantenimiento (informativo)
          </label>

          <div className="flex w-full flex-col gap-4">
            {(["discounts", "surcharges"] as const).map((kind) => {
              const list = kind === "discounts" ? discounts : surcharges;
              const meta = adjustmentKinds[kind];
              const label = meta.label;
              const subtotal =
                kind === "discounts" ? discountTotal : surchargeTotal;
              return (
                <section
                  key={kind}
                  aria-labelledby={`appointment-${kind}`}
                  className="border-base-300 flex w-full flex-col overflow-hidden rounded-xl border bg-white"
                >
                  <header className="bg-neutral border-base-300 flex w-full items-center gap-3 border-b px-3 py-2.5 text-white">
                    <span
                      aria-hidden="true"
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg",
                        meta.iconClassName,
                      )}
                    >
                      <meta.Icon className="size-4.5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <h3
                        id={`appointment-${kind}`}
                        className="text-sm font-semibold"
                      >
                        {label}
                      </h3>
                      <p className="text-xs text-white/50">{meta.hint}</p>
                    </span>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-bold tabular-nums",
                        subtotal
                          ? meta.amountClassName
                          : "text-base-content/50",
                      )}
                    >
                      {subtotal ? `${meta.sign}${money(subtotal)}` : money(0)}
                    </span>
                  </header>
                  <div className="flex w-full flex-1 flex-col gap-2 p-3">
                    {list.fields.length === 0 ? (
                      <p className="text-base-content/60 text-sm">
                        Sin {label.toLowerCase()} por ahora.
                      </p>
                    ) : null}
                    {list.fields.map((field, index) => (
                      <div
                        key={field.formKey}
                        className="grid grid-cols-[minmax(0,1fr)_8rem_auto] items-start gap-2"
                      >
                        <div>
                          <Input
                            aria-label={`Concepto de ${label.toLowerCase()} ${index + 1}`}
                            placeholder="Concepto"
                            {...register(`${kind}.${index}.concept`)}
                          />
                          {errors[kind]?.[index]?.concept ? (
                            <p className="text-error text-xs">
                              {errors[kind]?.[index]?.concept?.message}
                            </p>
                          ) : null}
                        </div>
                        <div>
                          <FormMoneyInput
                            aria-label={`Monto de ${label.toLowerCase()} ${index + 1}`}
                            aria-invalid={Boolean(
                              errors[kind]?.[index]?.amount,
                            )}
                            control={control}
                            name={`${kind}.${index}.amount`}
                          />
                          {errors[kind]?.[index]?.amount ? (
                            <p className="text-error text-xs">
                              {errors[kind]?.[index]?.amount?.message}
                            </p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          aria-label={`Quitar ${meta.one} ${index + 1}`}
                          className="btn btn-ghost btn-square text-error"
                          onClick={() => list.remove(index)}
                        >
                          <Trash2Icon className="size-4" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      className="border-base-300 text-primary-ink hover:border-secondary hover:bg-base-200/50 mt-auto flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-dashed text-sm font-semibold transition-colors"
                      onClick={() =>
                        list.append({ concept: "", amount: Number.NaN })
                      }
                    >
                      <PlusIcon aria-hidden="true" className="size-4" />
                      Agregar {meta.one}
                    </button>
                  </div>
                </section>
              );
            })}
          </div>
          <Field
            className="col-span-full"
            htmlFor="appointment-info"
            label="Observaciones"
            error={errors.info?.message}
          >
            <Textarea id="appointment-info" {...register("info")} />
          </Field>
        </form>
        <AppointmentTicket
          pet={petQuery.data}
          petName={petQuery.data?.name ?? appointment?.petName}
          clientName={petQuery.data?.clientName ?? appointment?.clientName}
          datetime={datetime}
          durationMinutes={duration}
          services={
            servicesQuery.data
              ?.filter((service) => selectedServices.includes(service.id))
              .map((service) => service.name) ?? []
          }
          staff={staff
            .filter((employee) => selectedStaff.includes(employee.id))
            .map((employee) => employee.name)}
        >
          <AppointmentReceipt
            title="Cuenta estimada"
            totalLabel="Total estimado"
            gross={Number(gross || 0)}
            discounts={receiptLines(discountValues, "d")}
            surcharges={receiptLines(surchargeValues, "s")}
            net={net}
            paymentMethod={watch("paymentMethod")}
          />
        </AppointmentTicket>
      </div>
    </Modal>
  );
}
/**
 * Live preview of the agenda rules for the chosen time: when the dog leaves and
 * whether the salon is open and has room. It never blocks saving: the backend
 * decides, and its answer is the one shown if it rejects the appointment.
 */
function AvailabilityHint({
  datetime,
  durationMinutes,
  appointment,
}: {
  datetime: string;
  durationMinutes: number;
  /** The appointment being edited, which does not compete with itself. */
  appointment?: Appointment;
}) {
  const orgId = useSession().data?.orgId;
  const start = new Date(datetime);
  const valid =
    Boolean(datetime) &&
    Number.isFinite(start.getTime()) &&
    Number.isInteger(durationMinutes) &&
    durationMinutes >= 15;
  const day = valid ? format(start, "yyyy-MM-dd") : "";
  const settingsQuery = useQuery({
    queryKey: ["schedule", orgId, "settings"],
    queryFn: getSchedule,
    enabled: Boolean(orgId),
  });
  // The day is explicit because the API leaves past days out.
  const exceptionsQuery = useQuery({
    queryKey: ["schedule", orgId, "exceptions", day, day],
    queryFn: () => getScheduleExceptions({ from: day, to: day }),
    enabled: Boolean(orgId) && valid,
  });
  const dayQuery = useQuery({
    queryKey: ["appointments", orgId, "day", day],
    queryFn: () =>
      getAppointments({
        from: format(addDays(start, -1), "yyyy-MM-dd"),
        to: format(addDays(start, 1), "yyyy-MM-dd"),
      }),
    enabled: Boolean(orgId) && valid,
    retry: false,
  });
  if (!valid) return null;
  const end = new Date(start.getTime() + durationMinutes * 60_000);
  const leaves = `Sale a las ${format(end, "HH:mm")}`;
  if (settingsQuery.isError || exceptionsQuery.isError || dayQuery.isError)
    return (
      <p className="text-base-content/70 flex items-center gap-2 text-xs">
        <CircleAlertIcon aria-hidden="true" className="size-3.5" />
        {leaves}. No se pudo revisar la disponibilidad: se controla al guardar.
      </p>
    );
  if (!settingsQuery.data || !exceptionsQuery.data || !dayQuery.data)
    return (
      <p className="text-base-content/60 flex items-center gap-2 text-xs">
        <HourglassIcon aria-hidden="true" className="size-3.5" />
        {leaves}. Revisando la disponibilidad…
      </p>
    );
  const result = checkSlot({
    start,
    durationMinutes,
    settings: settingsQuery.data,
    exceptions: exceptionsQuery.data,
    appointments: dayQuery.data,
    excludeId: appointment?.id,
  });
  const free =
    result.ok && result.capacity !== null
      ? result.capacity - result.overlapping - 1
      : null;
  // The backend only checks the time again when the start or duration change.
  const unmoved =
    appointment !== undefined &&
    datetime === toLocalInput(appointment.datetime) &&
    durationMinutes === appointment.durationMinutes;
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-md border px-3 py-2 text-sm",
        result.ok
          ? "border-success/30 bg-success/10"
          : "border-warning/40 bg-warning/10",
      )}
    >
      {result.ok ? (
        <CircleCheckIcon
          aria-hidden="true"
          className="text-success mt-0.5 size-4 shrink-0"
        />
      ) : (
        <CircleAlertIcon
          aria-hidden="true"
          className="text-warning mt-0.5 size-4 shrink-0"
        />
      )}
      <span>
        <strong className="font-semibold tabular-nums">{leaves}.</strong>{" "}
        {!result.ok
          ? `${result.message}${unmoved ? " Podés guardar otros cambios sin moverlo." : ""}`
          : free === null
            ? "Todavía no hay un horario de atención guardado, así que no se controla la hora ni la cantidad de perros."
            : free
              ? `Después de este turno queda lugar para ${free} ${free === 1 ? "perro más" : "perros más"} en ese horario.`
              : "Con este turno se completa el lugar en ese horario."}
      </span>
    </p>
  );
}

const stateChips = {
  SCHEDULED: { Icon: CalendarClockIcon, tone: "warning" },
  COMPLETED: { Icon: CircleCheckIcon, tone: "success" },
  CANCELLED: { Icon: CircleXIcon, tone: "error" },
} as const satisfies Record<
  AppointmentState,
  { Icon: typeof CircleXIcon; tone: "warning" | "success" | "error" }
>;

export function AppointmentDetailsModal({
  id,
  isOpen,
  onClose,
  children,
}: {
  id: number;
  isOpen: boolean;
  onClose: () => void;
  children?: ReactNode;
}) {
  const session = useSession();
  const query = useQuery<
    Awaited<ReturnType<typeof getAppointment>>,
    ServerError
  >({
    queryKey: ["appointments", session.data?.orgId, "detail", id],
    queryFn: () => getAppointment(id),
    retry: false,
  });
  const appointment = query.data;
  const stateChip = appointment ? stateChips[appointment.state] : undefined;
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <DetailTitle Icon={ScissorsIcon}>
          {appointment
            ? `Turno de ${appointment.petName}`
            : "Detalle del turno"}
        </DetailTitle>
      }
      description={
        appointment
          ? `Detalle del turno de ${appointment.petName}`
          : "Detalle del turno"
      }
      footer={children}
    >
      {query.isPending ? (
        <LoadingSpinner aria-label="Cargando detalle" />
      ) : query.isError ? (
        <ErrorAlert message={getErrorMessage(query.error)} />
      ) : appointment ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <DetailChip Icon={UserRoundIcon} label="Responsable">
              {appointment.clientName}
            </DetailChip>
            {stateChip ? (
              <DetailChip Icon={stateChip.Icon} tone={stateChip.tone}>
                {stateLabels[appointment.state]}
              </DetailChip>
            ) : null}
            {appointment.maintenance ? (
              <DetailChip Icon={RefreshCwIcon} tone="accent">
                Mantenimiento
              </DetailChip>
            ) : null}
          </div>

          {/* Times use the device timezone, like the rest of the appointments. */}
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <DetailFact
              Icon={CalendarDaysIcon}
              label="Fecha"
              className="col-span-2"
            >
              <span className="inline-block first-letter:uppercase">
                {dayFormat.format(new Date(appointment.datetime))}
              </span>
            </DetailFact>
            <DetailFact
              Icon={ClockIcon}
              label="Horario"
              className="col-span-2 sm:col-span-1"
            >
              <span className="tabular-nums">
                {timeFormat.format(new Date(appointment.datetime))} a{" "}
                {timeFormat.format(new Date(appointment.endsAt))}
              </span>
            </DetailFact>
            <DetailFact Icon={HourglassIcon} label="Duración">
              {formatDuration(appointment.durationMinutes)}
            </DetailFact>
            <DetailFact
              Icon={UsersRoundIcon}
              label="Quién lo atiende"
              className="sm:col-span-2"
            >
              {appointment.employees.length ? (
                appointment.employees
                  .map((employee) => employee.name)
                  .join(", ")
              ) : (
                <Unset>Sin asignar</Unset>
              )}
            </DetailFact>
          </dl>

          {appointment.state === "CANCELLED" ? (
            <DetailNote Icon={CircleXIcon} title="Motivo de la cancelación">
              {appointment.cancelReason || <Unset>Sin motivo cargado</Unset>}
            </DetailNote>
          ) : null}

          <DetailServices
            services={appointment.services.map((service) => service.name)}
          />

          <AppointmentReceipt
            title="Cuenta"
            totalLabel="Total"
            gross={appointment.grossPrice}
            discounts={appointment.discounts.map((item) => ({
              key: `d-${item.id}`,
              concept: item.concept,
              amount: item.amount,
            }))}
            surcharges={appointment.surcharges.map((item) => ({
              key: `s-${item.id}`,
              concept: item.concept,
              amount: item.amount,
            }))}
            net={appointment.netPrice}
            paymentMethod={appointment.paymentMethod}
          />

          <DetailNote Icon={NotebookPenIcon} title="Observaciones">
            {appointment.info || <Unset>Sin observaciones</Unset>}
          </DetailNote>

          <p className="text-base-content/60 flex items-start gap-2 text-xs">
            <HistoryIcon
              aria-hidden="true"
              className="mt-px size-3.5 shrink-0"
            />
            <span>
              Creado por {appointment.createdBy}. Última edición de{" "}
              {appointment.updatedBy}, el{" "}
              {appointmentDate(appointment.updatedAt)}
            </span>
          </p>
        </div>
      ) : null}
    </Modal>
  );
}

const dayFormat = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
});

// Discounts subtract and surcharges add: each kind keeps its own color, sign
// and icon in the form and in the receipt.
const adjustmentKinds = {
  discounts: {
    label: "Descuentos",
    one: "descuento",
    hint: "Se restan del precio bruto",
    Icon: BadgePercentIcon,
    iconClassName: "bg-success/15 text-success",
    amountClassName: "text-success",
    sign: "−",
  },
  surcharges: {
    label: "Recargos",
    one: "recargo",
    hint: "Se suman al precio bruto",
    Icon: BadgePlusIcon,
    iconClassName: "bg-primary/20 text-primary-ink",
    amountClassName: "text-primary-ink",
    sign: "+",
  },
} as const;

type ReceiptLine = { key: string; concept: string; amount: number };

/** The form's adjustments as receipt lines, skipping rows without an amount. */
function receiptLines(
  values: { concept: string; amount: number }[],
  prefix: string,
): ReceiptLine[] {
  return values.flatMap((item, index) =>
    item.amount
      ? [
          {
            key: `${prefix}-${index}`,
            concept: item.concept.trim() || "Sin concepto",
            amount: item.amount,
          },
        ]
      : [],
  );
}

/** The bill as a salon ticket: base price, adjustments and the total. */
function AppointmentReceipt({
  title,
  totalLabel,
  gross,
  discounts,
  surcharges,
  net,
  paymentMethod,
}: {
  title: string;
  totalLabel: string;
  gross: number;
  discounts: ReceiptLine[];
  surcharges: ReceiptLine[];
  net: number;
  paymentMethod: Appointment["paymentMethod"] | undefined;
}) {
  return (
    <section
      aria-label={title}
      className="border-base-300 relative rounded-xl border bg-white"
    >
      <h3 className="text-primary-ink flex items-center gap-1.5 px-4 pt-3 text-[11px] font-semibold">
        <ReceiptTextIcon aria-hidden="true" className="size-3.5" />
        {title}
      </h3>
      <dl className="flex flex-col gap-1.5 px-4 pt-2 pb-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Precio bruto</dt>
          <dd className="tabular-nums">{money(gross)}</dd>
        </div>
        {discounts.map((item) => (
          <div key={item.key} className="flex justify-between gap-3">
            <dt className="text-base-content/75 min-w-0">
              Descuento: {item.concept}
            </dt>
            <dd className="text-success shrink-0 font-semibold tabular-nums">
              −{money(item.amount)}
            </dd>
          </div>
        ))}
        {surcharges.map((item) => (
          <div key={item.key} className="flex justify-between gap-3">
            <dt className="text-base-content/75 min-w-0">
              Recargo: {item.concept}
            </dt>
            <dd className="text-primary-ink shrink-0 font-semibold tabular-nums">
              +{money(item.amount)}
            </dd>
          </div>
        ))}
      </dl>
      {/* Ticket perforation: notches on both edges of a dashed tear line. */}
      <div aria-hidden="true" className="relative">
        <span className="bg-base-100 border-base-300 absolute -top-2 -left-2 size-4 rounded-full border" />
        <span className="bg-base-100 border-base-300 absolute -top-2 -right-2 size-4 rounded-full border" />
        <div className="border-base-300 mx-4 border-t border-dashed" />
      </div>
      <div className="flex items-end justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-base font-bold">{totalLabel}</p>
          <p className="text-base-content/70 flex items-center gap-1.5 text-sm">
            <WalletIcon aria-hidden="true" className="size-4" />
            {paymentMethod
              ? paymentLabels[paymentMethod]
              : "Pago sin registrar"}
          </p>
        </div>
        <p className="text-primary-ink text-3xl font-bold tracking-tight tabular-nums">
          {money(net)}
        </p>
      </div>
    </section>
  );
}
const dayMonthFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
});
const dayMonthYearFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});
/** The year only when it is not the current one: the last visit can be old. */
function visitDate(datetime: string) {
  const date = new Date(datetime);
  return (
    date.getFullYear() === new Date().getFullYear()
      ? dayMonthFormat
      : dayMonthYearFormat
  ).format(date);
}
const ticketDayFormat = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  day: "numeric",
  month: "numeric",
});
const weightFormat = new Intl.NumberFormat("es-AR", {
  maximumFractionDigits: 2,
});

/** One line under the pet picker: what the dog is and when it last came. */
function PetHint({
  pet,
  petError,
  lastVisit,
  historyLoaded,
  historyError,
}: {
  pet?: Pet;
  petError: boolean;
  lastVisit?: AppointmentSummary;
  historyLoaded: boolean;
  historyError: boolean;
}) {
  const profile = pet
    ? [
        pet.breedName ?? speciesLabels[pet.species],
        pet.size ? sizeLabels[pet.size].toLowerCase() : null,
        pet.weight !== null ? `${weightFormat.format(pet.weight)} kg` : null,
      ]
        .filter(Boolean)
        .join(", ")
    : null;
  const history = lastVisit
    ? `Último turno el ${visitDate(lastVisit.datetime)}: ${lastVisit.services.join(", ")}.`
    : historyError
      ? "No se pudo revisar su último turno."
      : historyLoaded
        ? "Todavía no tiene turnos completados."
        : null;
  if (!profile && !history && !petError) return null;
  return (
    <p className="text-base-content/70 -mt-2 text-xs">
      {petError ? "No se pudo cargar la ficha. " : null}
      {profile ? `${profile}. ` : null}
      {history}
    </p>
  );
}

/**
 * The appointment as a salon ticket that fills in while the form is completed:
 * who comes, when, what is done and the estimated bill.
 */
function AppointmentTicket({
  pet,
  petName,
  clientName,
  datetime,
  durationMinutes,
  services,
  staff,
  children,
}: {
  pet?: Pet;
  petName?: string;
  clientName?: string;
  datetime: string;
  durationMinutes: number;
  services: string[];
  staff: string[];
  /** The estimated bill, under the ticket. */
  children: ReactNode;
}) {
  const start = datetime ? new Date(datetime) : null;
  const hasStart = Boolean(start && Number.isFinite(start.getTime()));
  const hasDuration = Number.isInteger(durationMinutes) && durationMinutes > 0;
  const end =
    start && hasStart && hasDuration
      ? new Date(start.getTime() + durationMinutes * 60_000)
      : null;
  return (
    <aside
      aria-label="Resumen del turno"
      className="flex flex-col gap-3 lg:sticky lg:top-0 lg:w-80 lg:shrink-0"
    >
      <section className="border-base-300 flex flex-col gap-4 rounded-xl border bg-white p-4">
        <div className="text-base-content/70 flex items-baseline justify-between gap-3 text-xs font-semibold">
          <span>Turno</span>
          <span className="tabular-nums first-letter:uppercase">
            {start && hasStart ? ticketDayFormat.format(start) : "Sin fecha"}
          </span>
        </div>
        <div className="min-w-0">
          <p className="truncate text-xl font-bold">
            {petName ?? "Sin mascota"}
          </p>
          {clientName ? (
            <p className="text-base-content/70 truncate text-sm">
              de {clientName}
            </p>
          ) : null}
        </div>
        <div className="flex items-center gap-2.5 text-2xl font-bold tabular-nums">
          <span>{start && hasStart ? timeFormat.format(start) : "--:--"}</span>
          <span
            aria-hidden="true"
            className="border-base-300 flex-1 border-t-2 border-dashed"
          />
          <span className="text-base-content/60">
            {end ? timeFormat.format(end) : "--:--"}
          </span>
        </div>
        <ul className="flex flex-col gap-1.5 text-sm">
          {services.length ? (
            services.map((service) => (
              <li key={service} className="flex items-center gap-2">
                <ScissorsIcon
                  aria-hidden="true"
                  className="text-primary size-3.5 shrink-0"
                />
                {service}
              </li>
            ))
          ) : (
            <li className="text-base-content/60">Sin servicios todavía</li>
          )}
          {staff.map((name) => (
            <li
              key={name}
              className="text-base-content/70 flex items-center gap-2"
            >
              <UserRoundIcon aria-hidden="true" className="size-3.5 shrink-0" />
              {name}
            </li>
          ))}
        </ul>
        {pet?.allergy || pet?.info ? (
          <div
            className={cn(
              "flex flex-col gap-1.5 rounded-lg px-3 py-2.5 text-sm",
              pet.allergy ? "bg-warning/10" : "bg-base-200",
            )}
          >
            {pet.allergy ? (
              <span className="text-warning-ink flex items-center gap-1.5 text-xs font-semibold">
                <CircleAlertIcon aria-hidden="true" className="size-3.5" />
                Tiene alergias
              </span>
            ) : null}
            {pet.info ? (
              <p className="line-clamp-3 whitespace-pre-wrap">{pet.info}</p>
            ) : null}
          </div>
        ) : null}
      </section>
      {children}
      <p className="text-base-content/60 text-xs">
        El ticket se completa a medida que cargás el turno.
      </p>
    </aside>
  );
}

export type AppointmentAction = "complete" | "reopen" | "cancel" | "delete";

// Reopening leads back to "Agendado", so it takes that state's amber tone.
const actionStyles = {
  complete: {
    title: "Completar turno",
    done: "Turno completado",
    icon: CircleCheckIcon,
    type: "success",
  },
  reopen: {
    title: "Volver a agendar",
    done: "Turno agendado de nuevo",
    icon: CalendarClockIcon,
    type: "warning",
  },
  cancel: {
    title: "Cancelar turno",
    done: "Turno cancelado",
    icon: CalendarXIcon,
    type: "danger",
  },
  delete: {
    title: "Eliminar turno",
    done: "Turno eliminado",
    icon: Trash2Icon,
    type: "danger",
  },
} satisfies Record<
  AppointmentAction,
  { title: string; done: string; icon: LucideIcon; type: DialogTypes }
>;

export function AppointmentActionModal({
  appointment,
  action,
  isOpen,
  onClose,
}: {
  appointment: AppointmentSummary;
  action: AppointmentAction;
  isOpen: boolean;
  onClose: () => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const [payment, setPayment] = useState(appointment.paymentMethod ?? "");
  const [reason, setReason] = useState("");
  const style = actionStyles[action];
  const descriptions = {
    complete:
      "El turno quedará completado y no podrá editarse sin volver a agendarlo.",
    reopen:
      appointment.state === "CANCELLED"
        ? "El turno vuelve a la agenda si su horario sigue libre."
        : "El turno volverá a estar agendado y permitirá editar sus datos.",
    cancel:
      "El turno queda en la agenda como cancelado y libera su lugar. Un administrador puede volver a agendarlo.",
    delete:
      "Se eliminará el turno con sus servicios, descuentos y recargos. Esta acción no se puede deshacer.",
  };
  const mutation = useMutation<unknown, ServerError, number>({
    mutationFn: async (id) => {
      if (action === "delete") return deleteAppointment(id);
      if (action === "cancel") return cancelAppointment(id, reason);
      if (action === "reopen" && appointment.state === "CANCELLED")
        return restoreAppointment(id);
      return (
        await apiClient.post(
          `/api/appointments/${id}/${action}`,
          action === "complete"
            ? {
                paymentMethod: payment
                  ? paymentMethodSchema.parse(payment)
                  : null,
              }
            : undefined,
        )
      ).data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["appointments", session.data?.orgId],
      });
      toast.success(style.done);
      onClose();
    },
  });
  return (
    <AlertWithMutationModal
      isOpen={isOpen}
      onClose={onClose}
      mutation={mutation}
      data={appointment.id}
      title={style.title}
      description={descriptions[action]}
      buttonText={style.title}
      cancelText={action === "cancel" ? "Volver" : undefined}
      icon={style.icon}
      type={style.type}
    >
      <div className="flex flex-col gap-4">
        <ModalSummary
          title={appointment.petName}
          detail={appointment.clientName}
          aside={`${format(new Date(appointment.datetime), "HH:mm")} a ${format(new Date(appointment.endsAt), "HH:mm")}`}
          asideDetail={new Date(appointment.datetime).toLocaleDateString(
            "es-AR",
            { weekday: "long", day: "numeric", month: "long" },
          )}
        >
          {action === "complete" ? (
            <>
              <span>Total a cobrar</span>
              <strong className="text-success-ink text-lg tabular-nums">
                {money(appointment.netPrice)}
              </strong>
            </>
          ) : null}
        </ModalSummary>
        <InfoNote className="text-left">{descriptions[action]}</InfoNote>
        {action === "cancel" ? (
          <label className="text-base-content flex flex-col gap-2 text-left text-sm font-medium">
            Motivo (opcional)
            <Textarea
              value={reason}
              maxLength={250}
              placeholder="Por ejemplo: el cliente avisó que no puede venir"
              onChange={(event) => setReason(event.target.value)}
            />
          </label>
        ) : null}
        {action === "complete" ? (
          <label className="text-base-content flex flex-col gap-2 text-left text-sm font-medium">
            Forma de pago
            <SelectInput
              aria-label="Forma de pago"
              value={payment}
              onValueChange={setPayment}
              options={[
                { value: "", label: "Sin registrar" },
                ...Object.entries(paymentLabels).map(([value, label]) => ({
                  value,
                  label,
                })),
              ]}
            />
          </label>
        ) : null}
      </div>
    </AlertWithMutationModal>
  );
}
