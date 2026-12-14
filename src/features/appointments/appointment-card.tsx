import {
  CalendarClockIcon,
  CircleCheckIcon,
  CircleXIcon,
  ClockIcon,
  DogIcon,
  RefreshCwIcon,
  ScissorsIcon,
  UsersRoundIcon,
  WalletIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { AppearArticle } from "@/components/appear";
import { appointmentDate, money } from "@/features/shared/format";
import { cn } from "@/lib/cn";
import { paymentLabels, type AppointmentSummary } from "./schemas";

// Times and dates use the device timezone, like the rest of the appointments.
const timeFormat = new Intl.DateTimeFormat("es-AR", {
  hour: "2-digit",
  minute: "2-digit",
});
const weekdayFormat = new Intl.DateTimeFormat("es-AR", { weekday: "long" });
const monthFormat = new Intl.DateTimeFormat("es-AR", { month: "short" });

const states = {
  SCHEDULED: {
    label: "Agendado",
    Icon: CalendarClockIcon,
    className: "bg-warning/15 [&>svg]:text-warning",
  },
  COMPLETED: {
    label: "Completado",
    Icon: CircleCheckIcon,
    className: "bg-success/15 [&>svg]:text-success",
  },
  CANCELLED: {
    label: "Cancelado",
    Icon: CircleXIcon,
    className: "bg-error/10 text-error",
  },
} as const;

/** One appointment as a card; `children` holds its actions. */
export function AppointmentCard({
  appointment,
  children,
}: {
  appointment: AppointmentSummary;
  children?: ReactNode;
}) {
  const date = new Date(appointment.datetime);
  const state = states[appointment.state];
  return (
    <AppearArticle
      className={cn(
        "bg-base-100 border-base-300 rounded-box relative flex flex-col gap-2.5 border p-3.5",
        appointment.state === "CANCELLED" && "opacity-75",
      )}
    >
      {appointment.maintenance ? (
        <span className="bg-accent text-accent-content absolute -top-2 right-4 flex items-center gap-1 rounded-full px-2 py-px text-[11px] font-semibold">
          <RefreshCwIcon aria-hidden="true" className="size-2.5" />
          Mantenimiento
        </span>
      ) : null}

      <header className="flex items-start gap-3">
        {/* Calendar sheet with the rings of the WoofDesk logo */}
        <div
          aria-hidden="true"
          className="bg-neutral text-neutral-content relative flex w-11 shrink-0 flex-col items-center rounded-lg pt-2 pb-1"
        >
          <span className="bg-primary absolute -top-0.5 left-2.5 h-2.5 w-1 rounded-full" />
          <span className="bg-primary absolute -top-0.5 right-2.5 h-2.5 w-1 rounded-full" />
          <span className="text-lg leading-none font-bold tabular-nums">
            {date.getDate()}
          </span>
          <span className="text-secondary text-[11px] font-semibold capitalize">
            {monthFormat.format(date).replace(".", "")}
          </span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-baseline gap-2">
              <span className="flex items-center gap-1 font-bold tabular-nums">
                <ClockIcon
                  aria-hidden="true"
                  className="text-primary-ink size-3.5 self-center"
                />
                {timeFormat.format(date)}
                <span className="text-base-content/60 font-normal">
                  a {timeFormat.format(new Date(appointment.endsAt))}
                </span>
              </span>
              <span className="text-base-content/70 truncate text-xs capitalize">
                {weekdayFormat.format(date)}
              </span>
            </p>
            <span
              className={cn(
                "flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold",
                state.className,
              )}
            >
              <state.Icon aria-hidden="true" className="size-3" />
              {state.label}
            </span>
          </div>
          <p className="sr-only">{appointmentDate(appointment.datetime)}</p>
          <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm">
            <DogIcon
              aria-hidden="true"
              className="text-primary size-3.5 shrink-0"
            />
            <span className="truncate">
              <strong className="font-semibold">{appointment.petName}</strong>{" "}
              <span className="text-base-content/70">
                de {appointment.clientName}
              </span>
            </span>
          </p>
        </div>
      </header>

      {appointment.employees.length ? (
        <p className="text-base-content/70 flex min-w-0 items-center gap-1.5 text-xs">
          <UsersRoundIcon aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">
            {appointment.employees.map((employee) => employee.name).join(", ")}
          </span>
        </p>
      ) : null}

      <ul aria-label="Servicios" className="flex flex-wrap gap-1">
        {appointment.services.map((service) => (
          <li
            key={service}
            className="bg-neutral text-neutral-content flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium"
          >
            <ScissorsIcon
              aria-hidden="true"
              className="text-secondary size-2.5"
            />
            {service}
          </li>
        ))}
      </ul>

      <footer className="border-base-300 mt-auto flex items-center justify-between gap-2 border-t pt-2">
        <div className="min-w-0">
          <p className="font-bold tabular-nums">
            <span className="sr-only">Total: </span>
            {money(appointment.netPrice)}
          </p>
          <p className="text-base-content/70 flex items-center gap-1 text-[11px]">
            <WalletIcon aria-hidden="true" className="size-3" />
            {appointment.paymentMethod
              ? paymentLabels[appointment.paymentMethod]
              : "Pago sin registrar"}
          </p>
        </div>
        {children}
      </footer>
    </AppearArticle>
  );
}
