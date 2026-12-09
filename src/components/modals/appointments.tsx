"use client";
import { FormDateTimePicker } from "@/components/date";
import { FormSelect, SelectInput } from "@/components/select-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFieldArray, useForm } from "react-hook-form";
import { useState, type ReactNode } from "react";
import {
  CalendarClockIcon,
  CalendarDaysIcon,
  CircleCheckIcon,
  ClockIcon,
  HistoryIcon,
  NotebookPenIcon,
  PlusIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ScissorsIcon,
  Trash2Icon,
  UserRoundIcon,
  WalletIcon,
} from "lucide-react";
import {
  DetailChip,
  DetailFact,
  DetailNote,
  DetailServices,
  DetailTitle,
} from "@/components/detail";
import { toast } from "sonner";
import { Modal, AlertWithMutationModal } from "@/components/modal";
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
  appointmentSchema,
  paymentLabels,
  paymentMethodSchema,
  type Appointment,
  type AppointmentInput,
  type AppointmentSummary,
} from "@/features/appointments/schemas";
import { getAppointment } from "@/features/appointments/requests";
import { getServices } from "@/features/services/requests";
import { getPets } from "@/features/pets/requests";
import { money, appointmentDate } from "@/features/shared/format";
import { useSession } from "@/features/session/session.client";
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
  onCreated,
}: {
  isOpen: boolean;
  onClose: () => void;
  initialDatetime?: string;
  /** Runs after the appointment is saved, before the modal closes. */
  onCreated?: () => void;
}) {
  return (
    <AppointmentForm
      isOpen={isOpen}
      onClose={onClose}
      initialDatetime={initialDatetime}
      onCreated={onCreated}
    />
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
  onCreated,
}: {
  appointment?: Appointment;
  initialDatetime?: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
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
  const gross = watch("grossPrice");
  const discountValues = watch("discounts");
  const surchargeValues = watch("surcharges");
  const net =
    Number(gross || 0) -
    discountValues.reduce((sum, d) => sum + (d.amount || 0), 0) +
    surchargeValues.reduce((sum, s) => sum + (s.amount || 0), 0);
  const mutation = useMutation<Appointment, ServerError, AppointmentInput>({
    mutationFn: async (data) => {
      const response = await apiClient.request({
        method: appointment ? "PUT" : "POST",
        url: appointment
          ? `/api/appointments/${appointment.id}`
          : "/api/appointments",
        data: { ...data, datetime: new Date(data.datetime).toISOString() },
      });
      return appointmentSchema.parse(response.data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["appointments", session.data?.orgId],
      });
      toast.success(appointment ? "Cambios guardados" : "Turno agregado");
      if (!appointment) onCreated?.();
      onClose();
    },
  });
  const isCompleted = appointment?.state === "COMPLETED";
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      locked={mutation.isPending}
      title={appointment ? "Editar turno" : "Agregar turno"}
      className="max-w-3xl"
      footer={
        <fieldset
          disabled={
            isCompleted || servicesQuery.isError || servicesQuery.isPending
          }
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
      <form
        id="appointment-form"
        className="modal-form grid gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={handleSubmit((data) => {
          if (!mutation.isPending) mutation.mutate(data);
        })}
      >
        {isCompleted ? (
          <div className="bg-warning/10 text-warning col-span-full rounded-xl p-3 text-sm">
            El turno está completado. Un administrador debe volver a agendarlo
            antes de editar.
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
                  className="border-secondary/30 flex cursor-pointer items-center gap-2 rounded-xl border bg-white px-3 py-2 text-sm"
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
                          : selectedServices.filter((id) => id !== service.id),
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
        <Field htmlFor="appointment-payment" label="Forma de pago">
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
        <label className="col-span-full flex items-center gap-3 text-sm">
          <input
            type="checkbox"
            className="checkbox checkbox-sm checkbox-primary"
            {...register("maintenance")}
          />
          Turno de mantenimiento (informativo)
        </label>
        {(["discounts", "surcharges"] as const).map((kind) => {
          const list = kind === "discounts" ? discounts : surcharges;
          const label = kind === "discounts" ? "Descuentos" : "Recargos";
          return (
            <fieldset
              key={kind}
              className="border-secondary/25 col-span-full space-y-2 rounded-xl border p-3"
            >
              <legend className="px-1 text-sm font-medium">{label}</legend>
              {list.fields.map((field, index) => (
                <div
                  key={field.formKey}
                  className="grid grid-cols-[minmax(0,1fr)_9rem_auto] gap-2"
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
                      aria-invalid={Boolean(errors[kind]?.[index]?.amount)}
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
                    aria-label="Quitar ajuste"
                    className="btn btn-ghost btn-square text-error"
                    onClick={() => list.remove(index)}
                  >
                    <Trash2Icon className="size-4" />
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => list.append({ concept: "", amount: Number.NaN })}
              >
                <PlusIcon className="size-4" />
                Agregar {kind === "discounts" ? "descuento" : "recargo"}
              </button>
            </fieldset>
          );
        })}
        <div className="bg-accent/15 col-span-full flex items-center justify-between rounded-xl p-4">
          <span className="text-sm">Total estimado</span>
          <strong className="text-xl">{money(net)}</strong>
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
    </Modal>
  );
}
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
  const completed = appointment?.state === "COMPLETED";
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
            <DetailChip
              Icon={completed ? CircleCheckIcon : CalendarClockIcon}
              tone={completed ? "success" : "warning"}
            >
              {completed ? "Completado" : "Agendado"}
            </DetailChip>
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
              label="Hora"
              className="col-span-2 sm:col-span-1"
            >
              <span className="tabular-nums">
                {timeFormat.format(new Date(appointment.datetime))}
              </span>
            </DetailFact>
          </dl>

          <DetailServices
            services={appointment.services.map((service) => service.name)}
          />

          <AppointmentReceipt appointment={appointment} />

          <DetailNote Icon={NotebookPenIcon} title="Observaciones">
            {appointment.info || "Sin observaciones."}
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

/** The bill as a salon ticket: base price, adjustments and the total. */
function AppointmentReceipt({ appointment }: { appointment: Appointment }) {
  return (
    <section
      aria-label="Cuenta del turno"
      className="border-base-300 bg-base-200/50 relative rounded-xl border"
    >
      <h3 className="text-primary-ink flex items-center gap-1.5 px-4 pt-3 text-[11px] font-semibold">
        <ReceiptTextIcon aria-hidden="true" className="size-3.5" />
        Cuenta
      </h3>
      <dl className="flex flex-col gap-1.5 px-4 pt-2 pb-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt>Precio bruto</dt>
          <dd className="tabular-nums">{money(appointment.grossPrice)}</dd>
        </div>
        {appointment.discounts.map((item) => (
          <div key={`d-${item.id}`} className="flex justify-between gap-3">
            <dt className="text-base-content/75 min-w-0">
              Descuento: {item.concept}
            </dt>
            <dd className="text-success shrink-0 font-semibold tabular-nums">
              −{money(item.amount)}
            </dd>
          </div>
        ))}
        {appointment.surcharges.map((item) => (
          <div key={`s-${item.id}`} className="flex justify-between gap-3">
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
        <div className="min-w-0">
          <p className="text-primary-ink text-[11px] font-semibold">Total</p>
          <p className="text-base-content/70 flex items-center gap-1 text-xs">
            <WalletIcon aria-hidden="true" className="size-3.5" />
            {appointment.paymentMethod
              ? paymentLabels[appointment.paymentMethod]
              : "Pago sin registrar"}
          </p>
        </div>
        <p className="text-2xl font-bold tracking-tight tabular-nums">
          {money(appointment.netPrice)}
        </p>
      </div>
    </section>
  );
}
export function AppointmentActionModal({
  appointment,
  action,
  isOpen,
  onClose,
}: {
  appointment: AppointmentSummary;
  action: "complete" | "reopen" | "delete";
  isOpen: boolean;
  onClose: () => void;
}) {
  const session = useSession();
  const queryClient = useQueryClient();
  const [payment, setPayment] = useState(appointment.paymentMethod ?? "");
  const titles = {
    complete: "Completar turno",
    reopen: "Volver a agendar",
    delete: "Eliminar turno",
  };
  const doneMessages = {
    complete: "Turno completado",
    reopen: "Turno agendado de nuevo",
    delete: "Turno eliminado",
  };
  const mutation = useMutation<unknown, ServerError, number>({
    mutationFn: async (id) => {
      if (action === "delete") {
        await apiClient.delete(`/api/appointments/${id}`);
        return;
      }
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
      toast.success(doneMessages[action]);
      onClose();
    },
  });
  return (
    <AlertWithMutationModal
      isOpen={isOpen}
      onClose={onClose}
      mutation={mutation}
      data={appointment.id}
      title={titles[action]}
      description={titles[action]}
      buttonText={titles[action]}
      type={action === "delete" ? "danger" : "success"}
    >
      <div className="space-y-4">
        <p>
          <strong>{appointment.petName}</strong> ·{" "}
          {appointmentDate(appointment.datetime)}
        </p>
        <p>
          {action === "delete"
            ? "Se eliminará el turno con sus servicios, descuentos y recargos. Esta acción no se puede deshacer."
            : action === "reopen"
              ? "El turno volverá a estar agendado y permitirá editar sus datos."
              : "El turno quedará completado y no podrá editarse sin volver a agendarlo."}
        </p>
        {action === "complete" ? (
          <label className="flex flex-col gap-2 text-left text-sm">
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
