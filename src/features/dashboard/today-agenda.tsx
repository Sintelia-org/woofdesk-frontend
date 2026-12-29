import { format, isSameDay } from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarOffIcon,
  CheckIcon,
  CoffeeIcon,
  PlusIcon,
  RefreshCwIcon,
} from "lucide-react";
import { Fragment } from "react";
import { RestingState, Unset } from "@/components/grooming-marks";
import { nameTone } from "@/components/header";
import { NavigationLink as Link } from "@/components/layout/route-navigation";
import { Button } from "@/components/shadcn/button";
import type { AppointmentSummary } from "@/features/appointments/schemas";
import { cn } from "@/lib/cn";
import type { AgendaDay } from "./agenda-insights";
import { capitalize } from "./format";
import { Panel, PanelNote } from "./panel";

const time = (value: string) => format(new Date(value), "HH:mm");

/**
 * Scrolls the agenda so the current time is near the top when the list is
 * taller than its panel. Module-level so React calls it on mount only.
 */
function showNow(node: HTMLLIElement | null) {
  const list = node?.closest<HTMLElement>("[data-agenda-scroll]");
  if (!node || !list || list.scrollHeight <= list.clientHeight) return;
  list.scrollTop +=
    node.getBoundingClientRect().top - list.getBoundingClientRect().top - 16;
}

function NowMark({ now }: { now: Date }) {
  return (
    <li ref={showNow} className="flex items-center gap-2 py-1">
      <span className="bg-primary-ink text-base-100 rounded-full px-2 py-0.5 text-xs font-bold tabular-nums">
        <span className="sr-only">Ahora, </span>
        {format(now, "HH:mm")}
      </span>
      <span aria-hidden="true" className="bg-primary h-0.5 flex-1" />
    </li>
  );
}

/** One appointment: the pet first, the time aligned on the right. */
function AgendaRow({
  appointment,
  onDetails,
}: {
  appointment: AppointmentSummary;
  onDetails: (id: number) => void;
}) {
  const done = appointment.state === "COMPLETED";
  const staff = appointment.employees.map((employee) => employee.name);
  return (
    <li>
      <button
        type="button"
        onClick={() => onDetails(appointment.id)}
        className="rounded-field hover:bg-base-200/70 flex w-full cursor-pointer items-center gap-2.5 p-2 text-left transition-colors"
      >
        <span
          aria-hidden="true"
          className={cn(
            "relative flex size-8.5 shrink-0 items-center justify-center rounded-full text-sm font-bold",
            done
              ? "bg-base-300 text-base-content/70"
              : nameTone(appointment.petName),
          )}
        >
          {appointment.petName.charAt(0).toUpperCase()}
          {done ? (
            <span className="bg-success-ink text-success-content ring-base-100 absolute -right-0.5 -bottom-0.5 flex size-4 items-center justify-center rounded-full ring-2">
              <CheckIcon className="size-2.5" />
            </span>
          ) : null}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-center gap-1.5">
            <strong
              className={cn("truncate text-sm", done && "text-base-content/70")}
            >
              {appointment.petName}
            </strong>
            {appointment.maintenance ? (
              <span className="bg-accent text-accent-content flex shrink-0 items-center gap-1 rounded-full px-1.5 text-xs font-semibold">
                <RefreshCwIcon aria-hidden="true" className="size-2.5" />
                <span aria-hidden="true">Mant.</span>
                <span className="sr-only">Mantenimiento</span>
              </span>
            ) : null}
            {done ? <span className="sr-only">, completado</span> : null}
          </span>
          <span className="text-base-content/70 block truncate text-xs">
            {appointment.services.length
              ? `${appointment.services.join(", ")}, `
              : ""}
            {staff.length ? (
              staff.join(" y ")
            ) : (
              <strong className="text-warning-ink">sin asignar</strong>
            )}
          </span>
        </span>
        <span className="shrink-0 text-right tabular-nums">
          <strong
            className={cn("block text-sm", done && "text-base-content/70")}
          >
            {time(appointment.datetime)}
          </strong>
          <span className="text-base-content/70 text-xs">
            a {time(appointment.endsAt)}
          </span>
        </span>
      </button>
    </li>
  );
}

/** The day's mark in the margin, like a pocket almanac: weekday, number, count. */
function DayMark({
  date,
  count,
  isToday,
  closed,
}: {
  date: string;
  count: number;
  isToday: boolean;
  closed: boolean;
}) {
  const day = new Date(date + "T12:00:00");
  return (
    <div className="sticky top-2 flex w-13 shrink-0 flex-col items-center self-start text-center">
      <span
        className={cn(
          "text-xs font-bold",
          isToday ? "text-primary-ink" : "text-base-content/70",
        )}
      >
        {isToday ? "Hoy" : capitalize(format(day, "EEE", { locale: es }))}
      </span>
      <span
        className={cn(
          "text-3xl leading-none font-bold tabular-nums",
          isToday && "text-primary-ink",
        )}
      >
        {format(day, "d")}
      </span>
      <span
        className={cn(
          "mt-1.5 rounded-full px-2 text-xs font-bold tabular-nums",
          isToday ? "bg-primary/20 text-primary-ink" : "bg-base-200",
        )}
      >
        {closed ? "–" : count}
        <span className="sr-only">
          {closed ? " cerrado" : count === 1 ? " turno" : " turnos"}
        </span>
      </span>
    </div>
  );
}

/**
 * Today and the next days with appointments, each day with its date in the
 * margin and its appointments beside it, and a mark at the current time.
 */
export function UpcomingAgenda({
  days,
  now,
  closedReason,
  appointmentsHref,
  onDetails,
  onCreate,
  className,
}: {
  days: AgendaDay[];
  now: Date;
  closedReason: string | null;
  appointmentsHref: string;
  onDetails: (id: number) => void;
  /** Missing for roles that cannot create appointments. */
  onCreate?: () => void;
  className?: string;
}) {
  const next = days.slice(1).find((day) => day.items.length)?.items[0];
  if (days.length === 1 && !days[0].items.length)
    return (
      <Panel
        className={className}
        kind="upcoming"
        subtitle="Hoy y los próximos días con turnos"
      >
        <RestingState
          className="flex-1 py-4"
          title={closedReason ? "Hoy no se atiende" : "Hoy se descansa"}
          action={
            onCreate ? (
              <Button type="button" size="sm" onClick={onCreate}>
                <PlusIcon aria-hidden="true" className="size-4" />
                Dar un turno
              </Button>
            ) : undefined
          }
        >
          {closedReason
            ? `${closedReason}. Tampoco hay turnos en el próximo mes.`
            : "No hay turnos para hoy ni para el próximo mes."}
        </RestingState>
      </Panel>
    );
  return (
    <Panel
      className={className}
      kind="upcoming"
      subtitle="Hoy y los próximos días con turnos"
    >
      {/* Scrolls when the panel has a bounded height; the padding keeps the
          focus ring of the rows visible. */}
      <ol
        data-agenda-scroll
        className="-mx-1 flex min-h-0 flex-1 flex-col overflow-y-auto px-1"
      >
        {days.map(({ date, items }, dayIndex) => {
          const isToday = dayIndex === 0;
          const day = new Date(date + "T12:00:00");
          const nowIndex = items.findIndex(
            (item) => new Date(item.datetime) > now,
          );
          const markAt = !isToday
            ? -1
            : nowIndex === -1
              ? items.length
              : nowIndex;
          return (
            <li
              key={date}
              className="border-base-300 flex gap-3 border-b py-3 first:pt-0 last:border-b-0"
            >
              <h3 className="sr-only">
                {isSameDay(day, now) ? "Hoy, " : ""}
                {format(day, "EEEE d 'de' MMMM", { locale: es })}
              </h3>
              <DayMark
                date={date}
                count={items.length}
                isToday={isToday}
                closed={isToday && !items.length && !!closedReason}
              />
              {items.length ? (
                <ol className="min-w-0 flex-1">
                  {items.map((item, index) => (
                    <Fragment key={item.id}>
                      {index === markAt ? <NowMark now={now} /> : null}
                      <AgendaRow appointment={item} onDetails={onDetails} />
                    </Fragment>
                  ))}
                  {markAt === items.length ? <NowMark now={now} /> : null}
                </ol>
              ) : (
                <PanelNote
                  Icon={closedReason ? CalendarOffIcon : CoffeeIcon}
                  title={closedReason ? "Hoy no se atiende" : "Hoy se descansa"}
                >
                  {closedReason ? `${closedReason}. ` : null}
                  {next ? (
                    <>
                      El próximo es{" "}
                      <strong className="text-base-content">
                        {next.petName}
                      </strong>
                      , el{" "}
                      {format(new Date(next.datetime), "EEEE d 'a las' HH:mm", {
                        locale: es,
                      })}
                      .
                    </>
                  ) : null}
                </PanelNote>
              )}
            </li>
          );
        })}
        {days.length === 1 ? (
          <li className="pt-3 pl-16 text-sm">
            <Unset>Después de hoy, nada más en el próximo mes</Unset>
          </li>
        ) : null}
      </ol>
      <Link
        href={appointmentsHref}
        className="text-primary-ink mt-auto flex min-h-11 items-center self-start text-sm font-semibold hover:underline"
      >
        Ver todos los turnos
      </Link>
    </Panel>
  );
}
