"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlusIcon,
  CheckIcon,
  ClockIcon,
  InfoIcon,
  PawPrintIcon,
  PlusIcon,
  ScissorsIcon,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { HangingSign } from "@/components/hanging-sign";
import { CreateAppointmentModal } from "@/components/modals/appointments";
import { ServiceModal } from "@/components/modals/services";
import { FormSelect } from "@/components/select-input";
import { Field } from "@/components/shadcn/field";
import { Input } from "@/components/shadcn/input";
import { serviceInputSchema, type Service } from "@/features/services/schemas";
import { apiClient } from "@/lib/http/client";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";
import { organizationInputSchema, type OrganizationInput } from "./schemas";
import { timezoneOptions } from "./timezones";

export function StepHeading({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="flex max-w-2xl flex-col gap-2">
      <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
        {title}
      </h1>
      <p className="text-base-content/70 text-sm leading-relaxed font-medium text-balance">
        {children}
      </p>
    </div>
  );
}

// ── Step 1: the salon ─────────────────────────────────────────────────────
export const ORGANIZATION_FORM_ID = "onboarding-organization";

export function OrganizationStep({
  defaults,
  created,
  onSubmit,
  onNameChange,
}: {
  defaults: OrganizationInput;
  created: boolean;
  onSubmit: (data: OrganizationInput) => void;
  onNameChange: (name: string) => void;
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<OrganizationInput>({
    resolver: zodResolver(organizationInputSchema),
    defaultValues: defaults,
  });
  return (
    <div className="flex flex-col gap-7">
      <StepHeading
        title={created ? "Tu peluquería" : "Contanos de tu peluquería"}
      >
        {created
          ? "Ya está creada. Si querés, corregí el nombre o la zona horaria."
          : "Con el nombre identificamos tu local, y con la zona horaria mostramos los turnos en tu horario. Podés cambiarlos más adelante."}
      </StepHeading>
      <form
        id={ORGANIZATION_FORM_ID}
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-2"
      >
        <Field
          htmlFor="org-name"
          label="Nombre del local"
          required
          error={errors.name?.message}
        >
          <Input
            id="org-name"
            autoComplete="organization"
            placeholder="Ej.: Peluquería Patitas"
            className="h-12 bg-white"
            {...register("name", {
              onChange: (event) => onNameChange(event.target.value),
            })}
          />
        </Field>
        <Field
          htmlFor="org-timezone"
          label="Zona horaria"
          required
          error={errors.timezone?.message}
        >
          <FormSelect
            id="org-timezone"
            control={control}
            name="timezone"
            options={timezoneOptions()}
            entityName="zonas horarias"
            className="h-12 bg-white"
          />
        </Field>
        <div className="bg-secondary/20 border-secondary/40 flex w-full items-center gap-3 rounded-md border p-2">
          <InfoIcon className="text-base-content/70 size-5 min-w-5" />
          <p className="text-base-content/70 w-full text-sm text-balance">
            Los turnos se agendan y se agrupan por día en este horario, sin
            importar desde dónde entre cada persona.
          </p>
        </div>
      </form>
    </div>
  );
}

// ── Shared pieces for the optional steps ─────────────────────────────────
/** The onboarding's add action ("Agregar otro servicio", "Agregar persona"…). */
export function AddButton({
  Icon = PlusIcon,
  children,
  onClick,
  disabled,
}: {
  Icon?: LucideIcon;
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="bg-primary flex min-h-9 cursor-pointer items-center gap-2 rounded-md border px-4 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
    >
      <Icon aria-hidden="true" className="size-4" />
      {children}
    </button>
  );
}

// A full list scrolls inside its own box, so the step's heading and the
// Volver/Continuar actions stay where they are. `className` sets the height cap.
export function ListShell({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return (
    <ul
      className={cn(
        "border-base-300 divide-base-300 divide-y overflow-y-auto overscroll-contain rounded-xl border bg-white",
        className,
      )}
    >
      {children}
    </ul>
  );
}

/** The empty state of a step: a paw, what is missing and what to do. */
export function EmptyRow({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <li className="flex flex-col items-center gap-1.5 px-5 py-7 text-center">
      <PawPrintIcon
        aria-hidden="true"
        className="text-base-300 size-6.5"
        fill="currentColor"
      />
      <span className="font-bold">{title}</span>
      <span className="text-base-content/70 max-w-md text-sm text-balance">
        {children}
      </span>
    </li>
  );
}

/**
 * A count of what is already loaded ("5 servicios en tu lista"), with the
 * entity's icon. With no count it reads as a muted "nothing yet".
 */
export function Tally({
  Icon,
  count,
  children,
}: {
  Icon: LucideIcon;
  count: number;
  children: ReactNode;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-sm">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-7 shrink-0 items-center justify-center rounded-full",
          count
            ? "bg-primary/15 text-primary-ink"
            : "bg-base-200 text-base-content/50",
        )}
      >
        <Icon className="size-3.5" />
      </span>
      <span className={count ? "font-medium" : "text-base-content/60"}>
        {count ? (
          <>
            <strong className="text-primary-ink text-base font-bold tabular-nums">
              {count}
            </strong>{" "}
          </>
        ) : null}
        {children}
      </span>
    </span>
  );
}

// ── Services ──────────────────────────────────────────────────────────────
// Usual services of a grooming salon, one click away. Services have no price:
// the price is set on each appointment.
const presetServices = [
  { name: "Baño", detail: "Lavado, secado y cepillado" },
  { name: "Baño y corte", detail: "Baño con corte a tijera o máquina" },
  { name: "Corte de raza", detail: "El corte propio de cada raza" },
  { name: "Deslanado", detail: "Para mantos dobles en la muda" },
  { name: "Corte de uñas", detail: "Rápido, sin turno largo" },
  { name: "Limpieza de oídos", detail: "Higiene y revisión" },
];
const presetNames = new Set(presetServices.map((p) => p.name.toLowerCase()));

// One row per service, all the same height: the detail stays on one line, and
// adding a service changes the status on the right, not the text.
function ServiceCheck({
  checked,
  pending,
}: {
  checked: boolean;
  pending?: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-5.5 shrink-0 items-center justify-center rounded-md border-[1.5px]",
        checked
          ? "border-neutral bg-primary text-neutral"
          : "border-base-content/40",
        pending && "animate-pulse",
      )}
    >
      {checked ? <CheckIcon className="size-3.5" /> : null}
    </span>
  );
}

function ServiceText({ name, detail }: { name: string; detail: string }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:gap-4">
      <span className="font-semibold sm:w-40 sm:shrink-0">{name}</span>
      <span className="text-base-content/70 truncate text-sm">{detail}</span>
    </span>
  );
}

function InListPill() {
  return (
    <span className="bg-neutral text-neutral-content shrink-0 rounded-full px-2.5 py-1 text-xs font-bold">
      En tu lista
    </span>
  );
}

export function ServicesStep({
  orgId,
  services,
}: {
  orgId: number;
  services: Service[];
}) {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const existing = new Set(services.map((s) => s.name.trim().toLowerCase()));
  // Services added through "Agregar otro servicio" (or before the
  // onboarding): everything that is not one of the presets.
  const custom = services.filter(
    (s) => !presetNames.has(s.name.trim().toLowerCase()),
  );
  const quickAdd = useMutation<unknown, ServerError, string>({
    mutationFn: (name) =>
      apiClient.post(
        "/api/services",
        serviceInputSchema.parse({ name, info: "" }),
      ),
    onSuccess: async (_, name) => {
      await queryClient.invalidateQueries({ queryKey: ["services", orgId] });
      await queryClient.invalidateQueries({
        queryKey: ["appointments", orgId],
      });
      toast.success(`${name} agregado`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  return (
    <div className="flex flex-col gap-6">
      <StepHeading title="¿Qué servicios ofrecen?">
        Tocá los que hacen hoy y se suman a tu lista. El precio no va acá: lo
        cargás en cada turno, porque cambia con cada perro.
      </StepHeading>
      <ListShell className="max-h-120">
        {presetServices.map((preset) => {
          const added = existing.has(preset.name.toLowerCase());
          const pending =
            quickAdd.isPending && quickAdd.variables === preset.name;
          return (
            <li key={preset.name}>
              <button
                type="button"
                aria-pressed={added}
                disabled={added || quickAdd.isPending}
                onClick={() => quickAdd.mutate(preset.name)}
                className={cn(
                  "flex min-h-15 w-full items-center gap-4 px-4 py-2.5 text-left transition-colors",
                  added
                    ? "bg-base-200/60 cursor-default"
                    : "hover:bg-base-200/40 cursor-pointer disabled:cursor-wait",
                )}
              >
                <ServiceCheck checked={added} pending={pending} />
                <ServiceText name={preset.name} detail={preset.detail} />
                {added ? (
                  <InListPill />
                ) : (
                  <span className="text-primary-ink shrink-0 text-sm font-semibold">
                    {pending ? "Sumando…" : "Sumar"}
                  </span>
                )}
              </button>
            </li>
          );
        })}
        {custom.length ? (
          <>
            <li className="bg-base-200 text-base-content/70 sticky top-0 px-4 pt-2.5 pb-2 text-sm font-semibold">
              Creados por vos
            </li>
            {custom.map((service) => (
              <li
                key={service.id}
                className="flex min-h-15 items-center gap-4 px-4 py-2.5"
              >
                <ServiceCheck checked />
                <ServiceText
                  name={service.name}
                  detail={service.info || "Sin descripción"}
                />
                <InListPill />
              </li>
            ))}
          </>
        ) : null}
      </ListShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AddButton onClick={() => setIsModalOpen(true)}>
          Agregar otro servicio
        </AddButton>
        <Tally Icon={ScissorsIcon} count={services.length}>
          {services.length === 0
            ? "Todavía no cargaste servicios"
            : services.length === 1
              ? "servicio en tu lista"
              : "servicios en tu lista"}
        </Tally>
      </div>
      {isModalOpen ? (
        <ServiceModal isOpen onClose={() => setIsModalOpen(false)} />
      ) : null}
    </div>
  );
}

// ── First appointment ────────────────────────────────────────────────────
export function FirstAppointmentStep({
  pets,
  done,
  onCreated,
  onGoToClients,
}: {
  pets: number;
  done: boolean;
  onCreated: () => void;
  onGoToClients: () => void;
}) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  return (
    <div className="flex flex-col gap-6">
      <StepHeading title="Agendá tu primer turno">
        Elegí el perro, el día y la hora, y los servicios que lleva. Después lo
        ves en la Agenda y en Turnos.
      </StepHeading>
      {pets === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <ListShell className="w-full">
            <EmptyRow title="Todavía no cargaste mascotas">
              Para agendar un turno necesitás un cliente con al menos un perro.
              Cargalos en el paso Clientes.
            </EmptyRow>
          </ListShell>
          <AddButton Icon={PawPrintIcon} onClick={onGoToClients}>
            Ir a Clientes
          </AddButton>
        </div>
      ) : (
        <div className="border-base-300 flex flex-col items-start gap-4 rounded-xl border p-6 sm:flex-row sm:items-center">
          <span
            aria-hidden="true"
            className="bg-neutral text-primary flex size-14 shrink-0 items-center justify-center rounded-2xl"
          >
            <CalendarPlusIcon className="size-7" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-semibold">
              {done ? "Ya agendaste tu primer turno" : "Tu agenda está vacía"}
            </p>
            <p className="text-base-content/70 text-sm text-balance">
              {done
                ? "Podés agendar otro ahora o seguir desde la Agenda."
                : "Con un turno cargado ya ves cómo se arma el día."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsModalOpen(true)}
            className="bg-neutral text-neutral-content hover:bg-neutral/85 flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-md px-4 text-sm font-semibold transition-colors"
          >
            <ClockIcon aria-hidden="true" className="text-primary size-4" />
            Agendar turno
          </button>
        </div>
      )}
      {isModalOpen ? (
        <CreateAppointmentModal
          isOpen
          onClose={() => setIsModalOpen(false)}
          onCreated={onCreated}
        />
      ) : null}
    </div>
  );
}

// ── A step the backend added that this screen does not know yet ──────────
export function GenericStep({ name }: { name: string }) {
  return (
    <StepHeading title={name}>
      Este paso se completa desde el menú del sistema. Marcalo como hecho cuando
      lo termines, o omitilo por ahora.
    </StepHeading>
  );
}

// ── Done ──────────────────────────────────────────────────────────────────
export function DoneStep({
  orgId,
  orgName,
  rows,
}: {
  orgId: number;
  orgName: string;
  rows: { label: string; done: boolean }[];
}) {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <div className="self-start">
        <HangingSign label="Abierto" />
      </div>
      <StepHeading title={`${orgName} ya está lista`}>
        Configuraste lo esencial. Lo que dejaste para después lo podés hacer
        desde el menú cuando quieras.
      </StepHeading>
      <ul className="border-base-300 divide-base-300 divide-y overflow-hidden rounded-xl border">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center gap-3 px-4 py-3.5">
            {row.done ? (
              <CheckIcon
                aria-hidden="true"
                className="text-success size-4.5 shrink-0"
              />
            ) : (
              <span
                aria-hidden="true"
                className="border-base-content/30 size-4.5 shrink-0 rounded-full border-2 border-dashed"
              />
            )}
            <span
              className={cn(
                "font-medium",
                !row.done ? "text-base-content/60" : "italic",
              )}
            >
              {row.label}
              {row.done ? null : <span className="sr-only">: pendiente</span>}
            </span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-3">
        <Link
          href={`/${orgId}/dashboard`}
          className="bg-neutral text-neutral-content hover:bg-neutral/85 flex min-h-12 items-center rounded-md px-6 font-semibold transition-colors"
        >
          Ir al resumen
        </Link>
        <Link
          href={`/${orgId}/agenda`}
          className="border-neutral hover:bg-base-200 flex min-h-12 items-center rounded-md border px-6 font-semibold transition-colors"
        >
          Ver la agenda
        </Link>
      </div>
    </div>
  );
}
