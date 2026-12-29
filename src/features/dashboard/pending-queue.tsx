import { useMutation, useQueryClient } from "@tanstack/react-query";
import { differenceInCalendarDays, format } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarClockIcon,
  CalendarXIcon,
  CheckIcon,
  ChevronDownIcon,
  CircleCheckIcon,
  EllipsisIcon,
  HistoryIcon,
  UserPlusIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  AppointmentActionModal,
  UpdateAppointmentModal,
  type AppointmentAction,
} from "@/components/modals/appointments";
import { CalendarLeaf } from "@/components/grooming-marks";
import { Button } from "@/components/shadcn/button";
import {
  Dropdown,
  DropdownButton,
  DropdownContent,
  DropdownItem,
  DropdownLabel,
} from "@/components/shadcn/dropdown";
import { assignEmployees } from "@/features/appointments/requests";
import type { AppointmentSummary } from "@/features/appointments/schemas";
import type { EmployeeOption } from "@/features/employees/schemas";
import { cn } from "@/lib/cn";
import { useSession } from "@/features/session/session.client";
import { getErrorMessage } from "@/lib/query";
import { busyWith, type PendingItem } from "./agenda-insights";
import { capitalize } from "./format";
import { Panel } from "./panel";

type Staff = Pick<EmployeeOption, "id" | "name">;
type Kind = PendingItem["kind"];

const pendingStyles: Record<
  Kind,
  { label: string; filter: string; Icon: LucideIcon; tone: string; dot: string }
> = {
  unclosed: {
    label: "Sin cerrar",
    filter: "Sin cerrar",
    Icon: HistoryIcon,
    tone: "bg-warning/20 text-warning-ink",
    dot: "bg-warning-ink",
  },
  unassigned: {
    label: "Sin empleado asignado",
    filter: "Sin asignar",
    Icon: UserPlusIcon,
    tone: "bg-info/15 text-info-ink",
    dot: "bg-info-ink",
  },
  outside: {
    label: "Fuera del horario de atención",
    filter: "Fuera de horario",
    Icon: CalendarXIcon,
    tone: "bg-error/10 text-error-ink",
    dot: "bg-error-ink",
  },
};
const kinds = Object.keys(pendingStyles) as Kind[];

const time = (value: string) => format(new Date(value), "HH:mm");
/** Rows listed before "Ver todos", so the panel keeps a steady height. */
const ROWS_SHOWN = 5;

/** "Hace 21 días", "Mañana": how far the appointment's day is. */
function distanceLabel(start: Date, now: Date) {
  const days = differenceInCalendarDays(start, now);
  if (days === 0) return "Hoy";
  if (Math.abs(days) === 1) return days < 0 ? "Ayer" : "Mañana";
  return days < 0 ? `Hace ${-days} días` : `En ${days} días`;
}

function rowTitle(item: PendingItem) {
  const pet = item.appointment.petName;
  if (item.kind === "unclosed") return `${pet} sigue agendado`;
  if (item.kind === "unassigned") return `Nadie va a atender a ${pet}`;
  return `${pet} quedó fuera del horario`;
}

/** "Asignar" opens the staff list, those free at that time first. */
function AssignMenu({
  appointment,
  employees,
  employeesFailed,
  appointments,
}: {
  appointment: AppointmentSummary;
  employees: Staff[] | undefined;
  employeesFailed: boolean;
  appointments: AppointmentSummary[];
}) {
  const orgId = useSession().data?.orgId;
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (employee: Staff) =>
      assignEmployees(appointment.id, [employee.id]),
    onSuccess: async (_, employee) => {
      await queryClient.invalidateQueries({
        queryKey: ["appointments", orgId],
      });
      toast.success(`${employee.name} va a atender a ${appointment.petName}`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const start = new Date(appointment.datetime);
  const end = new Date(appointment.endsAt);
  const options = (employees ?? [])
    .map((employee) => ({
      employee,
      busy: busyWith(employee.id, start, end, appointments, appointment.id),
    }))
    .toSorted((left, right) => Number(!!left.busy) - Number(!!right.busy));
  return (
    <Dropdown>
      <DropdownButton asChild>
        <Button size="sm" variant="secondary" loading={mutation.isPending}>
          {mutation.isPending ? "Asignando…" : "Asignar"}
          <ChevronDownIcon aria-hidden="true" className="size-3.5" />
          <span className="sr-only">
            {" "}
            a alguien el turno de {appointment.petName}
          </span>
        </Button>
      </DropdownButton>
      <DropdownContent align="end" className="w-64">
        <DropdownLabel className="text-base-content/70 text-xs">
          Asignar a {appointment.petName}, {time(appointment.datetime)} a{" "}
          {time(appointment.endsAt)}
        </DropdownLabel>
        {!employees ? (
          <DropdownItem disabled>
            {employeesFailed
              ? "No se pudo cargar el personal."
              : "Cargando el personal…"}
          </DropdownItem>
        ) : !options.length ? (
          <DropdownItem disabled>No hay personal activo.</DropdownItem>
        ) : (
          options.map(({ employee, busy }) => (
            <DropdownItem
              key={employee.id}
              onSelect={() => mutation.mutate(employee)}
              className="flex-col items-start gap-0"
            >
              <strong className="text-sm">{employee.name}</strong>
              <span
                className={cn(
                  "text-xs",
                  busy ? "text-warning-ink" : "text-success-ink",
                )}
              >
                {busy
                  ? `Tiene a ${busy.petName} de ${time(busy.datetime)} a ${time(busy.endsAt)}`
                  : "Libre en ese horario"}
              </span>
            </DropdownItem>
          ))
        )}
      </DropdownContent>
    </Dropdown>
  );
}

/** The other actions of a row, behind "⋯". */
function MoreMenu({
  petName,
  onEdit,
  onCancel,
}: {
  petName: string;
  onEdit?: () => void;
  onCancel?: () => void;
}) {
  return (
    <Dropdown>
      <DropdownButton asChild>
        <Button size="icon-sm" variant="ghost">
          <EllipsisIcon aria-hidden="true" className="size-4" />
          <span className="sr-only">
            Más acciones para el turno de {petName}
          </span>
        </Button>
      </DropdownButton>
      <DropdownContent align="end">
        {onEdit ? (
          <DropdownItem onSelect={onEdit}>Editar turno</DropdownItem>
        ) : null}
        {onCancel ? (
          <DropdownItem onSelect={onCancel} className="text-error-ink">
            Cancelar turno
          </DropdownItem>
        ) : null}
      </DropdownContent>
    </Dropdown>
  );
}

/**
 * Appointments that need someone to act, all in rows of the same height with
 * the action that resolves each one. Resolving an item removes its row.
 */
export function PendingQueue({
  items,
  now,
  isAdmin,
  employees,
  employeesFailed,
  appointments,
}: {
  items: PendingItem[];
  now: Date;
  isAdmin: boolean;
  employees: Staff[] | undefined;
  employeesFailed: boolean;
  appointments: AppointmentSummary[];
}) {
  const [filter, setFilter] = useState<Kind | "all">("all");
  const [showAll, setShowAll] = useState(false);
  const [action, setAction] = useState<{
    appointment: AppointmentSummary;
    action: AppointmentAction;
  }>();
  const [editId, setEditId] = useState<number>();

  if (!items.length)
    return (
      <Panel kind="pending">
        <div className="bg-success/10 rounded-field flex items-center gap-3 px-3.5 py-3">
          <CircleCheckIcon
            aria-hidden="true"
            className="text-success-ink size-6 shrink-0"
          />
          <div>
            <p className="text-sm font-semibold">Todo al día</p>
            <p className="text-base-content/70 text-xs">
              No hay turnos sin cerrar, sin asignar ni fuera del horario.
            </p>
          </div>
        </div>
      </Panel>
    );

  const counts = kinds.map((kind) => ({
    kind,
    count: items.filter((item) => item.kind === kind).length,
  }));
  // A filter whose last item got resolved falls back to everything.
  const active =
    filter !== "all" && items.some((item) => item.kind === filter)
      ? filter
      : "all";
  const filtered =
    active === "all" ? items : items.filter((item) => item.kind === active);
  const shown = showAll ? filtered : filtered.slice(0, ROWS_SHOWN);
  const filterButton = (pressed: boolean) =>
    cn(
      "flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition-colors",
      pressed
        ? "bg-neutral text-neutral-content border-neutral"
        : "bg-base-100 border-base-300 hover:bg-base-200",
    );

  return (
    <Panel
      kind="pending"
      aside={
        <span className="text-base-content/70 text-sm font-semibold tabular-nums">
          {items.length} {items.length === 1 ? "pendiente" : "pendientes"}
        </span>
      }
    >
      <div
        role="group"
        aria-label="Filtrar por tipo"
        className="flex flex-wrap gap-1.5"
      >
        <button
          type="button"
          aria-pressed={active === "all"}
          onClick={() => setFilter("all")}
          className={filterButton(active === "all")}
        >
          Todos <span className="opacity-70">{items.length}</span>
        </button>
        {counts.map(({ kind, count }) =>
          count ? (
            <button
              key={kind}
              type="button"
              aria-pressed={active === kind}
              onClick={() => setFilter(kind)}
              className={filterButton(active === kind)}
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2 rounded-full",
                  active === kind
                    ? "bg-neutral-content"
                    : pendingStyles[kind].dot,
                )}
              />
              {pendingStyles[kind].filter}{" "}
              <span className="opacity-70">{count}</span>
            </button>
          ) : null,
        )}
      </div>

      <ul aria-live="polite" className="flex flex-col">
        {shown.map((item) => {
          const { appointment } = item;
          const style = pendingStyles[item.kind];
          const start = new Date(appointment.datetime);
          const badge =
            item.kind === "outside" ? item.reason : distanceLabel(start, now);
          const edit = () => setEditId(appointment.id);
          const cancel = () => setAction({ appointment, action: "cancel" });
          return (
            <li
              key={appointment.id}
              className="border-base-300 flex min-h-20 flex-wrap items-center justify-end gap-x-3 gap-y-2 border-b py-2 last:border-b-0 @md:h-20 @md:flex-nowrap"
            >
              <CalendarLeaf date={start} />
              {/* Below @md the actions wrap under the text. */}
              <div className="min-w-44 flex-1 @md:min-w-0">
                <p className="truncate text-sm font-bold">
                  <span className="sr-only">{style.label}: </span>
                  {rowTitle(item)}
                </p>
                <p className="text-base-content/70 truncate text-xs tabular-nums">
                  <time dateTime={appointment.datetime}>
                    {capitalize(format(start, "EEEE", { locale: es }))}
                    <span className="sr-only">
                      {format(start, " d 'de' MMMM", { locale: es })}
                    </span>{" "}
                    a las {time(appointment.datetime)}
                  </time>
                  , de{" "}
                  <strong className="text-base-content font-semibold">
                    {appointment.clientName}
                  </strong>
                </p>
                <p
                  title={badge}
                  className={cn(
                    "mt-1 inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-xs font-semibold",
                    style.tone,
                  )}
                >
                  <style.Icon aria-hidden="true" className="size-3 shrink-0" />
                  <span className="truncate">{badge}</span>
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                {item.kind === "unassigned" ? (
                  <AssignMenu
                    appointment={appointment}
                    employees={employees}
                    employeesFailed={employeesFailed}
                    appointments={appointments}
                  />
                ) : item.kind === "outside" ? (
                  <Button size="sm" variant="neutral" onClick={edit}>
                    <CalendarClockIcon
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    Cambiar fecha
                  </Button>
                ) : isAdmin ? (
                  <Button
                    size="sm"
                    variant="default"
                    onClick={() =>
                      setAction({ appointment, action: "complete" })
                    }
                  >
                    <CheckIcon aria-hidden="true" className="size-3.5" />
                    Completar
                  </Button>
                ) : (
                  // Completing is ADMIN-only; the other roles can only cancel.
                  <Button size="sm" variant="danger" onClick={cancel}>
                    <XIcon aria-hidden="true" className="size-3.5" />
                    Cancelar turno
                  </Button>
                )}
                <MoreMenu
                  petName={appointment.petName}
                  onEdit={item.kind === "outside" ? undefined : edit}
                  onCancel={
                    item.kind === "unclosed" && !isAdmin ? undefined : cancel
                  }
                />
              </div>
            </li>
          );
        })}
      </ul>

      {filtered.length > ROWS_SHOWN ? (
        <div className="text-base-content/70 mt-auto flex items-center justify-between gap-3 text-sm">
          <span>
            Mostrando {shown.length} de {filtered.length}
          </span>
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="text-primary-ink flex min-h-11 cursor-pointer items-center font-semibold hover:underline"
          >
            {showAll ? "Ver menos" : `Ver los ${filtered.length}`}
          </button>
        </div>
      ) : null}

      {action ? (
        <AppointmentActionModal
          isOpen
          appointment={action.appointment}
          action={action.action}
          onClose={() => setAction(undefined)}
        />
      ) : null}
      {editId ? (
        <UpdateAppointmentModal
          isOpen
          id={editId}
          onClose={() => setEditId(undefined)}
        />
      ) : null}
    </Panel>
  );
}
