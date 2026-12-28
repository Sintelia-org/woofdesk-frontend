"use client";
import { MonthlyDatePicker } from "@/components/date";
import { SelectInput } from "@/components/select-input";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { addDays } from "date-fns";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/forms";
import { cn } from "@/lib/cn";
import dynamic from "next/dynamic";
import {
  calendarDate,
  calendarDay,
  calendarRange,
  movedAppointmentTime,
  type CalendarState,
  type CalendarTarget,
} from "./calendar";
import { useState } from "react";
import {
  ScissorsIcon,
  EyeIcon,
  CheckIcon,
  CircleXIcon,
  RotateCcwIcon,
} from "lucide-react";
import { GeneralHeader } from "@/components/header";
import { SearchToolbar, ActionButtons } from "@/components/entity-ui";
import { TablePagination, type DataPerPage } from "@/components/table";
import { AppearGroup, AppearItem, AppearList } from "@/components/appear";
import { ErrorInformer, ErrorState } from "@/components/error";
import { HangingSign } from "@/components/hanging-sign";
import { LoadingSpinner } from "@/components/loading";
import { CardsSkeleton } from "@/components/skeletons";
import {
  CreateAppointmentModal,
  UpdateAppointmentModal,
  AppointmentDetailsModal,
  AppointmentActionModal,
  type AppointmentAction,
} from "@/components/modals/appointments";
import { AppointmentDays } from "./appointment-card";
import { getAppointments, rescheduleAppointment } from "./requests";
import {
  appointmentStateSchema,
  type AppointmentSummary,
  type Appointment,
} from "./schemas";
import {
  getSchedule,
  getScheduleExceptions,
} from "@/features/schedule/requests";
import { localDate, normalize } from "@/features/shared/format";
import { useSession } from "@/features/session/session.client";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";

const AppointmentCalendar = dynamic(
  () =>
    import("./appointment-calendar").then(
      (module) => module.AppointmentCalendar,
    ),
  {
    loading: () => (
      <div className="bg-base-100 border-base-300 rounded-box flex min-h-0 flex-1 items-center justify-center border">
        <LoadingSpinner aria-label="Cargando calendario" />
      </div>
    ),
  },
);

type AppointmentCardActions = {
  appointment: AppointmentSummary;
  canWrite: boolean;
  isAdmin: boolean;
  onView: () => void;
  onEdit: () => void;
  onAction: (action: AppointmentAction) => void;
};

function AppointmentActions({
  appointment,
  canWrite,
  isAdmin,
  onView,
  onEdit,
  onAction,
}: Omit<AppointmentCardActions, "onView"> & { onView?: () => void }) {
  const scheduled = appointment.state === "SCHEDULED";
  return (
    <div className="flex flex-wrap items-center justify-end gap-1">
      <div className="bg-base-300 h-6 w-px" />
      {onView ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square"
          title="Ver detalle"
          aria-label="Ver detalle del turno"
          onClick={onView}
        >
          <EyeIcon className="size-4" />
        </button>
      ) : null}
      <ActionButtons
        onEdit={canWrite && scheduled ? onEdit : undefined}
        onDelete={isAdmin && scheduled ? () => onAction("delete") : undefined}
      />
      {canWrite && scheduled ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square text-error"
          title="Cancelar turno"
          aria-label="Cancelar turno"
          onClick={() => onAction("cancel")}
        >
          <CircleXIcon className="size-4" />
        </button>
      ) : null}
      {isAdmin ? (
        <button
          type="button"
          className="btn btn-ghost btn-sm btn-square text-success"
          title={scheduled ? "Completar" : "Volver a agendar"}
          aria-label={scheduled ? "Completar turno" : "Volver a agendar turno"}
          onClick={() => onAction(scheduled ? "complete" : "reopen")}
        >
          {scheduled ? (
            <CheckIcon className="size-4" />
          ) : (
            <RotateCcwIcon className="size-4" />
          )}
        </button>
      ) : null}
    </div>
  );
}
export function AppointmentsPage() {
  const queryClient = useQueryClient();
  const session = useSession();
  const orgId = session.data?.orgId;
  const [display, setDisplay] = useState<"calendar" | "table">("calendar");
  const [calendar, setCalendar] = useState<CalendarState>(() => ({
    view: "month",
    date: localDate(),
  }));
  const showCalendar = display === "calendar";
  const [createDatetime, setCreateDatetime] = useState<string>();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<DataPerPage>(10);
  const [range, setRange] = useState(() => ({
    from: localDate(),
    to: localDate(
      new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0),
    ),
  }));
  const [state, setState] = useState("");
  const [maintenance, setMaintenance] = useState("");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [updateId, setUpdateId] = useState<number>();
  const [detailId, setDetailId] = useState<number>();
  const [action, setAction] = useState<{
    appointment: AppointmentSummary;
    type: AppointmentAction;
  }>();
  const visibleRange = showCalendar ? calendarRange(calendar) : range;
  // API boundaries are organization-local; padding covers device/organization timezone differences.
  const requestRange = showCalendar
    ? {
        from: calendarDay(addDays(calendarDate(visibleRange.from), -2)),
        to: calendarDay(addDays(calendarDate(visibleRange.to), 2)),
      }
    : range;
  const days =
    (new Date(range.to + "T12:00:00").getTime() -
      new Date(range.from + "T12:00:00").getTime()) /
    86400000;
  const validRange =
    showCalendar ||
    (!!range.from &&
      !!range.to &&
      Number.isFinite(days) &&
      days >= 0 &&
      days < 62);
  const appointmentsQuery = useQuery<
    Awaited<ReturnType<typeof getAppointments>>,
    ServerError
  >({
    queryKey: [
      "appointments",
      orgId,
      showCalendar ? "calendar" : "list",
      requestRange.from,
      requestRange.to,
      state,
      maintenance,
    ],
    queryFn: () =>
      getAppointments({
        ...requestRange,
        state: appointmentStateSchema.safeParse(state).data,
        maintenance: maintenance ? maintenance === "true" : undefined,
      }),
    enabled: !!orgId && validRange,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const canWrite =
    session.data?.role === "ADMIN" || session.data?.role === "RECEPTIONIST";
  const isAdmin = session.data?.role === "ADMIN";
  // Opening hours, closures and capacity shade the calendar.
  const settingsQuery = useQuery({
    queryKey: ["schedule", orgId, "settings"],
    queryFn: () => getSchedule(),
    enabled: Boolean(orgId) && showCalendar,
  });
  const exceptionsQuery = useQuery({
    // The visible range is explicit because the API leaves past days out.
    queryKey: [
      "schedule",
      orgId,
      "exceptions",
      visibleRange.from,
      visibleRange.to,
    ],
    queryFn: () => getScheduleExceptions(visibleRange),
    enabled: Boolean(orgId) && showCalendar,
  });
  const moveMutation = useMutation<
    Appointment,
    ServerError,
    { id: number; datetime: string }
  >({
    mutationFn: ({ id, datetime }) => rescheduleAppointment(id, datetime),
    onSuccess: () => {
      toast.success("Turno reprogramado");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "No se pudo reprogramar el turno."));
    },
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: ["appointments", orgId] }),
  });
  const records =
    appointmentsQuery.data
      ?.map((item) =>
        moveMutation.isPending && moveMutation.variables?.id === item.id
          ? {
              ...item,
              datetime: moveMutation.variables.datetime,
              endsAt: new Date(
                new Date(moveMutation.variables.datetime).getTime() +
                  item.durationMinutes * 60_000,
              ).toISOString(),
            }
          : item,
      )
      .filter(
        (item) =>
          !showCalendar ||
          (localDate(new Date(item.datetime)) >= visibleRange.from &&
            localDate(new Date(item.datetime)) <= visibleRange.to),
      )
      .filter((item) =>
        normalize(
          `${item.petName} ${item.clientName} ${item.services.join(" ")}`,
        ).includes(normalize(filter)),
      )
      .sort(
        (a, b) =>
          new Date(a.datetime).getTime() - new Date(b.datetime).getTime(),
      ) ?? [];

  function moveAppointment(id: number, target: CalendarTarget) {
    if (!canWrite || moveMutation.isPending) return;
    const appointment = records.find((item) => item.id === id);
    if (!appointment || appointment.state !== "SCHEDULED") return;
    const datetime = movedAppointmentTime(appointment.datetime, target);
    if (!datetime) {
      toast.error(
        "Ese horario no existe en tu zona horaria. Elegí otro horario.",
      );
      return;
    }
    if (
      new Date(datetime).getTime() === new Date(appointment.datetime).getTime()
    )
      return;
    moveMutation.mutate({ id, datetime });
  }
  const selectedAppointment = records.find((item) => item.id === detailId);
  return (
    <AppearGroup className="grid-page flex h-full min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6 lg:p-8">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <GeneralHeader
            title="Turnos"
            Svg={ScissorsIcon}
            count={records.length}
            description="Consultá el detalle, los cuidados y el precio de cada visita."
            button={
              canWrite && !showCalendar
                ? {
                    text: "Agregar turno",
                    onClick: () => {
                      setCreateDatetime(undefined);
                      setIsCreateModalOpen(true);
                    },
                  }
                : undefined
            }
          />
        </div>
        <AppearItem
          aria-label="Presentación de turnos"
          className="border-base-300 bg-base-100 flex shrink-0 gap-1 rounded-sm border p-1"
        >
          {(["calendar", "table"] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={display === value}
              disabled={moveMutation.isPending}
              className={cn(
                "rounded-sm px-3 py-1.5 text-xs font-medium",
                display === value
                  ? "bg-neutral text-neutral-content"
                  : "text-base-content/70 hover:bg-secondary/20",
              )}
              onClick={() => setDisplay(value)}
            >
              {value === "calendar" ? "Calendario" : "Tarjetas"}
            </button>
          ))}
        </AppearItem>
      </div>
      <SearchToolbar
        value={filter}
        onChange={(v) => {
          setFilter(v);
          setPage(1);
        }}
        placeholder="Buscar mascota, cliente o servicio…"
      >
        {!showCalendar ? (
          <>
            <label className="text-base-content/70 flex items-center gap-2 text-xs">
              Desde
              <MonthlyDatePicker
                className="h-9 w-52 bg-white text-xs"
                value={range.from}
                onChange={(from) => {
                  setRange({ ...range, from });
                  setPage(1);
                }}
              />
            </label>
            <label className="text-base-content/70 flex items-center gap-2 text-xs">
              Hasta
              <MonthlyDatePicker
                className="h-9 w-52 bg-white text-xs"
                value={range.to}
                onChange={(to) => {
                  setRange({ ...range, to });
                  setPage(1);
                }}
              />
            </label>
          </>
        ) : null}
        <SelectInput
          aria-label="Filtrar estado del turno"
          searchable={false}
          size="sm"
          className="h-9 min-w-0 flex-1 sm:w-44 sm:flex-none"
          value={state}
          onValueChange={(value) => {
            setState(value);
            setPage(1);
          }}
          options={[
            { value: "", label: "Todos los estados" },
            { value: "SCHEDULED", label: "Agendados" },
            { value: "COMPLETED", label: "Completados" },
            { value: "CANCELLED", label: "Cancelados" },
          ]}
        />
        <SelectInput
          aria-label="Filtrar mantenimiento"
          size="sm"
          className="h-9 min-w-0 flex-1 sm:w-44 sm:flex-none"
          value={maintenance}
          onValueChange={(value) => {
            setMaintenance(value);
            setPage(1);
          }}
          options={[
            { value: "", label: "Todas las visitas" },
            { value: "true", label: "Mantenimiento" },
            { value: "false", label: "Sin mantenimiento" },
          ]}
        />
      </SearchToolbar>
      {!showCalendar ? (
        <p className="text-base-content/70 shrink-0 text-xs font-medium">
          El rango se interpreta en la zona horaria de la peluquería (máximo 62
          días). Las horas se muestran en este dispositivo.
        </p>
      ) : null}
      {showCalendar && (settingsQuery.isError || exceptionsQuery.isError) ? (
        <ErrorAlert
          message={`No se pudo cargar el horario de atención, así que el calendario no marca las horas ni los días cerrados. ${getErrorMessage(settingsQuery.error ?? exceptionsQuery.error)}`}
        />
      ) : null}
      {showCalendar && moveMutation.isError ? (
        <ErrorAlert
          message={getErrorMessage(
            moveMutation.error,
            "No se pudo reprogramar el turno.",
          )}
          onClick={() => moveMutation.reset()}
        />
      ) : null}
      {showCalendar ? (
        <AppearItem className="flex min-h-0 flex-1 flex-col">
          <AppointmentCalendar
            state={calendar}
            onStateChange={setCalendar}
            appointments={records}
            schedule={
              settingsQuery.data && exceptionsQuery.data
                ? {
                    settings: settingsQuery.data,
                    exceptions: exceptionsQuery.data,
                  }
                : undefined
            }
            canWrite={canWrite}
            pendingId={
              moveMutation.isPending ? moveMutation.variables?.id : undefined
            }
            loading={appointmentsQuery.isPending}
            error={
              appointmentsQuery.isError ? (
                <ErrorState
                  error={appointmentsQuery.error}
                  retry={() => {
                    void appointmentsQuery.refetch();
                  }}
                />
              ) : undefined
            }
            onCreate={(datetime) => {
              setCreateDatetime(datetime);
              setIsCreateModalOpen(true);
            }}
            onView={setDetailId}
            onEdit={setUpdateId}
            onMove={moveAppointment}
          />
        </AppearItem>
      ) : !validRange ? (
        <ErrorInformer message="Seleccioná un rango válido de hasta 62 días." />
      ) : appointmentsQuery.isPending ? (
        <CardsSkeleton
          count={4}
          className="min-h-0 flex-1 overflow-hidden xl:grid-cols-2"
        />
      ) : appointmentsQuery.isError ? (
        <ErrorState
          error={appointmentsQuery.error}
          retry={() => {
            void appointmentsQuery.refetch();
          }}
        />
      ) : records.length ? (
        <AppearItem className="flex min-h-0 flex-1 flex-col gap-3">
          {/* Each page is grouped by day. */}
          <AppearList
            aria-label="Turnos"
            className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto"
          >
            <AppointmentDays
              appointments={records.slice((page - 1) * limit, page * limit)}
              canWrite={canWrite}
              isAdmin={isAdmin}
              onView={setDetailId}
              onEdit={setUpdateId}
              onAction={(appointment, type) => setAction({ appointment, type })}
            />
          </AppearList>
          <div className="bg-base-100 border-base-300 rounded-box shrink-0 overflow-hidden border">
            <TablePagination
              itemLabel="turnos"
              pagination={{
                page,
                limit,
                total: records.length,
                setPage,
                changeLimit: (value) => {
                  setLimit(value);
                  setPage(1);
                },
                showPageSize: true,
              }}
            />
          </div>
        </AppearItem>
      ) : (
        <div className="bg-base-100 border-base-300 rounded-box flex flex-col items-center gap-3 border p-10 text-center">
          <HangingSign label="Agenda libre" />
          <h2 className="mt-2 font-bold">No hay turnos para estos filtros</h2>
          <p className="text-base-content/70 text-sm">
            Ampliá el rango de fechas o cambiá los filtros
            {canWrite ? ", o agendá un turno nuevo." : "."}
          </p>
          {canWrite ? (
            <button
              type="button"
              className="btn btn-primary btn-sm mt-1"
              onClick={() => {
                setCreateDatetime(undefined);
                setIsCreateModalOpen(true);
              }}
            >
              Agregar turno
            </button>
          ) : null}
        </div>
      )}
      {isCreateModalOpen ? (
        <CreateAppointmentModal
          initialDatetime={createDatetime}
          isOpen
          onClose={() => setIsCreateModalOpen(false)}
        />
      ) : null}
      {updateId ? (
        <UpdateAppointmentModal
          isOpen
          id={updateId}
          onClose={() => setUpdateId(undefined)}
        />
      ) : null}
      {detailId ? (
        <AppointmentDetailsModal
          isOpen
          id={detailId}
          onClose={() => setDetailId(undefined)}
        >
          {selectedAppointment ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-base-content/55 text-xs">
                Acciones del turno
              </span>
              <AppointmentActions
                appointment={selectedAppointment}
                canWrite={canWrite}
                isAdmin={isAdmin}
                onEdit={() => {
                  setDetailId(undefined);
                  setUpdateId(selectedAppointment.id);
                }}
                onAction={(type) => {
                  setDetailId(undefined);
                  setAction({ appointment: selectedAppointment, type });
                }}
              />
            </div>
          ) : null}
        </AppointmentDetailsModal>
      ) : null}
      {action ? (
        <AppointmentActionModal
          isOpen
          appointment={action.appointment}
          action={action.type}
          onClose={() => setAction(undefined)}
        />
      ) : null}
    </AppearGroup>
  );
}
