import {
  CalendarClockIcon,
  CheckIcon,
  CircleCheckIcon,
  CircleXIcon,
  EllipsisIcon,
  EyeIcon,
  PencilIcon,
  RotateCcwIcon,
  Trash2Icon,
  UsersRoundIcon,
  type LucideIcon,
} from "lucide-react";
import { AppearArticle } from "@/components/appear";
import type { AppointmentAction } from "@/components/modals/appointments";
import {
  Dropdown,
  DropdownButton,
  DropdownContent,
  DropdownItem,
  DropdownSeparator,
} from "@/components/shadcn/dropdown";
import { formatDuration } from "@/features/schedule/schemas";
import { localDate, money } from "@/features/shared/format";
import { cn } from "@/lib/cn";
import {
  stateLabels,
  type AppointmentState,
  type AppointmentSummary,
} from "./schemas";

// Times and dates use the device timezone, like the rest of the appointments.
const timeFormat = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
});
const dayFormat = new Intl.DateTimeFormat("es-AR", {
  weekday: "long",
  day: "numeric",
  month: "long",
});

const states = {
  SCHEDULED: {
    icon: CalendarClockIcon,
    tone: "border-warning/40 bg-warning/15 text-warning-ink",
    ink: "text-warning-ink",
  },
  COMPLETED: {
    icon: CircleCheckIcon,
    tone: "border-success/40 bg-success/15 text-success-ink",
    ink: "text-success-ink",
  },
  CANCELLED: {
    icon: CircleXIcon,
    tone: "border-error/30 bg-error/10 text-error-ink",
    ink: "text-error-ink",
  },
} satisfies Record<
  AppointmentState,
  { icon: LucideIcon; tone: string; ink: string }
>;

type CardPermissions = {
  canWrite: boolean;
  isAdmin: boolean;
};

/** One appointment as a card, with its actions in the footer. */
export function AppointmentCard({
  appointment,
  canWrite,
  isAdmin,
  onView,
  onEdit,
  onAction,
}: CardPermissions & {
  appointment: AppointmentSummary;
  onView: () => void;
  onEdit: () => void;
  onAction: (action: AppointmentAction) => void;
}) {
  const scheduled = appointment.state === "SCHEDULED";
  const cancelled = appointment.state === "CANCELLED";
  const canEdit = canWrite && scheduled;
  const canDelete = isAdmin && scheduled;
  const state = states[appointment.state];
  const StateIcon = state.icon;
  return (
    <AppearArticle className="border-base-300 bg-base-100 rounded-box flex flex-col gap-3 border px-5 py-4">
      <div className="flex items-center gap-3.5">
        <span
          aria-hidden="true"
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-full border",
            state.tone,
          )}
        >
          <StateIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              "truncate text-lg font-bold",
              cancelled && "line-through",
            )}
          >
            {appointment.petName}
          </h3>
          <p className="text-base-content/70 truncate text-xs">
            {appointment.clientName}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="text-sm font-bold tabular-nums">
            {timeFormat.format(new Date(appointment.datetime))} a{" "}
            {timeFormat.format(new Date(appointment.endsAt))}
          </p>
          <p className="text-xs font-semibold">
            <span className={state.ink}>{stateLabels[appointment.state]}</span>{" "}
            <span className="text-base-content/70 font-medium">
              ({formatDuration(appointment.durationMinutes)})
            </span>
          </p>
        </div>
      </div>
      <p className="text-base-content/80 text-sm font-medium">
        {appointment.services.join(", ")}
      </p>
      <div className="text-base-content/70 flex flex-wrap items-center gap-x-3.5 gap-y-2 text-xs">
        <span className="inline-flex items-center gap-1.5">
          <UsersRoundIcon aria-hidden="true" className="size-3.5" />
          {appointment.employees.length ? (
            `Atiende ${appointment.employees.map((employee) => employee.name).join(", ")}`
          ) : (
            <strong className="text-warning-ink">Sin asignar</strong>
          )}
        </span>
        {appointment.maintenance ? (
          <span className="bg-success/15 text-success-ink rounded-full px-2 py-0.5 font-semibold">
            Visita de mantenimiento
          </span>
        ) : null}
        {cancelled && appointment.cancelReason ? (
          <span className="text-error-ink">
            Motivo: {appointment.cancelReason}
          </span>
        ) : null}
      </div>
      <div className="border-base-300 mt-auto flex items-center justify-between gap-3 border-t pt-3">
        <strong className={cn("tabular-nums", cancelled && "line-through")}>
          {money(appointment.netPrice)}
        </strong>
        <div className="flex items-center gap-2">
          {canEdit || canDelete ? (
            // Non-modal so a dialog opened from an item keeps pointer events.
            <Dropdown modal={false}>
              <DropdownButton
                className="btn btn-ghost btn-sm border-base-300 data-[state=open]:bg-base-200 border"
                aria-label="Más acciones del turno"
              >
                <EllipsisIcon aria-hidden="true" className="size-4" />
                Más
              </DropdownButton>
              <DropdownContent align="end" className="min-w-48">
                <DropdownItem onSelect={onView}>
                  <EyeIcon aria-hidden="true" className="size-4" />
                  Ver detalle
                </DropdownItem>
                {canEdit ? (
                  <>
                    <DropdownItem onSelect={onEdit}>
                      <PencilIcon aria-hidden="true" className="size-4" />
                      Editar
                    </DropdownItem>
                    <DropdownItem
                      className="text-error-ink"
                      onSelect={() => onAction("cancel")}
                    >
                      <CircleXIcon aria-hidden="true" className="size-4" />
                      Cancelar turno
                    </DropdownItem>
                  </>
                ) : null}
                {canDelete ? (
                  <>
                    <DropdownSeparator />
                    <DropdownItem
                      className="text-error-ink"
                      onSelect={() => onAction("delete")}
                    >
                      <Trash2Icon aria-hidden="true" className="size-4" />
                      Eliminar
                    </DropdownItem>
                  </>
                ) : null}
              </DropdownContent>
            </Dropdown>
          ) : (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={onView}
            >
              <EyeIcon aria-hidden="true" className="size-4" />
              Ver detalle
            </button>
          )}
          {isAdmin ? (
            scheduled ? (
              <button
                type="button"
                className="btn btn-sm border-success-ink bg-success-ink text-success-content hover:bg-success-ink/90"
                onClick={() => onAction("complete")}
              >
                <CheckIcon aria-hidden="true" className="size-4" />
                Completar
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => onAction("reopen")}
              >
                <RotateCcwIcon aria-hidden="true" className="size-4" />
                Volver a agendar
              </button>
            )
          ) : null}
        </div>
      </div>
    </AppearArticle>
  );
}

/** Cards grouped under a heading per device-local day, in the given order. */
export function AppointmentDays({
  appointments,
  canWrite,
  isAdmin,
  onView,
  onEdit,
  onAction,
}: CardPermissions & {
  appointments: AppointmentSummary[];
  onView: (id: number) => void;
  onEdit: (id: number) => void;
  onAction: (
    appointment: AppointmentSummary,
    action: AppointmentAction,
  ) => void;
}) {
  const days = Object.groupBy(appointments, (item) =>
    localDate(new Date(item.datetime)),
  );
  return Object.entries(days).map(([day, items]) => (
    <section key={day}>
      <h2 className="text-base-content/70 mb-3 text-sm font-bold">
        {dayFormat.format(new Date(day + "T12:00:00"))}
      </h2>
      <div className="grid gap-3 xl:grid-cols-2">
        {items?.map((item) => (
          <AppointmentCard
            key={item.id}
            appointment={item}
            canWrite={canWrite}
            isAdmin={isAdmin}
            onView={() => onView(item.id)}
            onEdit={() => onEdit(item.id)}
            onAction={(action) => onAction(item, action)}
          />
        ))}
      </div>
    </section>
  ));
}
