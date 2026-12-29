"use client";

import { Button } from "@/components/shadcn/button";
import { useEffect, useRef, useState, type ComponentProps } from "react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
} from "date-fns";
import { es } from "date-fns/locale";
import {
  CalendarDaysIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from "lucide-react";
import {
  useController,
  type Control,
  type FieldPathByValue,
  type FieldValues,
} from "react-hook-form";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/shadcn/popover";
import { Input } from "@/components/shadcn/input";
import { PickerOptions, PickerSearch } from "@/components/select-input";
import { cn } from "@/lib/cn";

const toDate = (value: string) => new Date(value + "T12:00:00");
const toValue = (value: Date) => format(value, "yyyy-MM-dd");

// "monthly" is the WoofDesk design (larger days, today ring and an "Ir a hoy"
// footer); "default" keeps the compact Gargano look used inside forms.
const calendarVariants = {
  default: {
    root: "w-72 max-w-full p-3",
    nav: "btn btn-ghost btn-sm btn-square shrink-0",
    period: "picker-trigger h-8 px-2 text-xs",
    day: "aspect-square rounded-sm text-sm",
    selected: "bg-primary text-primary-content font-semibold",
    today: "text-primary ring-primary/40 font-semibold ring-1 ring-inset",
  },
  monthly: {
    root: "w-84 max-w-full p-4",
    nav: "bg-base-200 hover:bg-secondary/30 rounded-field flex size-9 shrink-0 items-center justify-center disabled:opacity-40",
    period:
      "hover:bg-base-200 rounded-field flex h-9 items-center justify-center gap-1 px-2 text-[15px] font-bold",
    day: "h-10 rounded-field text-sm font-medium",
    selected: "bg-primary text-neutral font-bold",
    today: "ring-chart-bar font-semibold ring-[1.5px] ring-inset",
  },
} as const;

// Adapted from Gargano's date picker, preserving date-only strings at the API boundary.
export function DatePicker({
  value,
  onChange,
  min,
  max,
  variant = "default",
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  variant?: keyof typeof calendarVariants;
}) {
  const styles = calendarVariants[variant];
  const [month, setMonth] = useState(() =>
    startOfMonth(value ? toDate(value) : new Date()),
  );
  const [focusTarget, setFocusTarget] = useState("");
  const [panel, setPanel] = useState<"month" | "year" | null>(null);
  const [search, setSearch] = useState("");
  const calendarRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (focusTarget)
      calendarRef.current
        ?.querySelector<HTMLButtonElement>(`[data-day="${focusTarget}"]`)
        ?.focus();
  }, [focusTarget]);
  const days = eachDayOfInterval({
    start: startOfWeek(startOfMonth(month), { weekStartsOn: 1 }),
    end: endOfWeek(endOfMonth(month), { weekStartsOn: 1 }),
  });
  const today = toValue(new Date());
  const firstYear = min ? toDate(min).getFullYear() : 1900;
  const lastYear = max
    ? toDate(max).getFullYear()
    : Math.max(new Date().getFullYear() + 10, month.getFullYear());
  const disabled = (day: string) =>
    Boolean((min && day < min) || (max && day > max));
  const selectedInMonth = days.some((day) => toValue(day) === value);
  return (
    <div className={styles.root}>
      <div className="mb-3 flex items-center gap-1">
        <button
          type="button"
          aria-label="Mes anterior"
          className={styles.nav}
          disabled={Boolean(
            min && toValue(endOfMonth(addMonths(month, -1))) < min,
          )}
          onClick={() => setMonth(addMonths(month, -1))}
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <button
          type="button"
          aria-label="Mes"
          aria-expanded={panel === "month"}
          className={cn(styles.period, "min-w-0 flex-1 capitalize")}
          onClick={() => {
            setPanel(panel === "month" ? null : "month");
            setSearch("");
          }}
        >
          {format(month, "MMMM", { locale: es })}
          {variant === "monthly" ? (
            <ChevronDownIcon
              aria-hidden="true"
              className="text-base-content/70 size-3.5"
            />
          ) : null}
        </button>
        <button
          type="button"
          aria-label="Año"
          aria-expanded={panel === "year"}
          className={cn(styles.period, "w-20 shrink-0")}
          onClick={() => {
            setPanel(panel === "year" ? null : "year");
            setSearch("");
          }}
        >
          {month.getFullYear()}
          {variant === "monthly" ? (
            <ChevronDownIcon
              aria-hidden="true"
              className="text-base-content/70 size-3.5"
            />
          ) : null}
        </button>
        <button
          type="button"
          aria-label="Mes siguiente"
          className={styles.nav}
          disabled={Boolean(
            max && toValue(startOfMonth(addMonths(month, 1))) > max,
          )}
          onClick={() => setMonth(addMonths(month, 1))}
        >
          <ChevronRightIcon className="size-4" />
        </button>
      </div>
      {panel ? (
        <div className="border-secondary/25 overflow-hidden rounded-md border">
          <PickerSearch
            value={search}
            onChange={setSearch}
            label={panel === "year" ? "Buscar año" : "Buscar mes"}
          />
          <div className="max-h-56 overflow-y-auto">
            <PickerOptions
              entityName={panel === "year" ? "años" : "meses"}
              value={String(
                panel === "year" ? month.getFullYear() : month.getMonth(),
              )}
              options={(panel === "year"
                ? Array.from(
                    { length: Math.max(1, lastYear - firstYear + 1) },
                    (_, index) => ({
                      value: String(lastYear - index),
                      label: String(lastYear - index),
                    }),
                  )
                : Array.from({ length: 12 }, (_, index) => ({
                    value: String(index),
                    label: format(new Date(2024, index, 1), "MMMM", {
                      locale: es,
                    }),
                  }))
              ).filter((option) =>
                option.label
                  .toLocaleLowerCase("es")
                  .includes(search.toLocaleLowerCase("es")),
              )}
              onSelect={(next) => {
                setMonth(
                  panel === "year"
                    ? new Date(Number(next), month.getMonth(), 1)
                    : new Date(month.getFullYear(), Number(next), 1),
                );
                setPanel(null);
                setSearch("");
              }}
            />
          </div>
        </div>
      ) : (
        <>
          <div
            aria-hidden="true"
            className="text-base-content/50 mb-2 grid grid-cols-7 text-center text-xs font-medium"
          >
            {["Lu", "Ma", "Mi", "Ju", "Vi", "Sá", "Do"].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div
            ref={calendarRef}
            role="group"
            aria-label={format(month, "MMMM yyyy", { locale: es })}
            className="grid grid-cols-7 gap-1"
            onKeyDown={(event) => {
              const target = event.target;
              if (!(target instanceof HTMLButtonElement) || !target.dataset.day)
                return;
              const day = toDate(target.dataset.day);
              let next: Date;
              if (event.key === "ArrowRight") next = addDays(day, 1);
              else if (event.key === "ArrowLeft") next = addDays(day, -1);
              else if (event.key === "ArrowDown") next = addDays(day, 7);
              else if (event.key === "ArrowUp") next = addDays(day, -7);
              else if (event.key === "Home")
                next = startOfWeek(day, { weekStartsOn: 1 });
              else if (event.key === "End")
                next = endOfWeek(day, { weekStartsOn: 1 });
              else return;
              event.preventDefault();
              if (disabled(toValue(next))) return;
              setMonth(startOfMonth(next));
              setFocusTarget(toValue(next));
            }}
          >
            {days.map((day) => {
              const key = toValue(day);
              return (
                <button
                  key={key}
                  type="button"
                  data-day={key}
                  disabled={disabled(key)}
                  aria-label={format(day, "EEEE d 'de' MMMM 'de' yyyy", {
                    locale: es,
                  })}
                  aria-pressed={key === value}
                  aria-current={key === today ? "date" : undefined}
                  tabIndex={
                    key === value ||
                    (!selectedInMonth && key === toValue(startOfMonth(month)))
                      ? 0
                      : -1
                  }
                  className={cn(
                    "flex items-center justify-center disabled:cursor-not-allowed disabled:opacity-25",
                    styles.day,
                    key === value ? styles.selected : "hover:bg-secondary/30",
                    !isSameMonth(day, month) &&
                      key !== value &&
                      "text-base-content/35",
                    key === today && key !== value && styles.today,
                  )}
                  onClick={() => onChange(key)}
                >
                  <time dateTime={key}>{day.getDate()}</time>
                </button>
              );
            })}
          </div>
        </>
      )}
      {variant === "monthly" ? (
        <div className="border-base-300 mt-3 flex items-center justify-between gap-3 border-t pt-3">
          <span className="text-base-content/70 flex items-center gap-2 text-xs">
            <span
              aria-hidden="true"
              className="ring-chart-bar size-3.5 rounded-xs ring-[1.5px] ring-inset"
            />
            Hoy, {format(toDate(today), "EEEE d", { locale: es })}
          </span>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="text-primary-ink"
            onClick={() => {
              setPanel(null);
              setMonth(startOfMonth(toDate(today)));
              onChange(today);
            }}
          >
            Ir a hoy
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type DatePickerPopoverProps = Omit<
  ComponentProps<typeof PopoverTrigger>,
  "value" | "onChange" | "children" | "defaultValue"
> & {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  placeholder?: string;
  allowClear?: boolean;
};

export function DatePickerPopover({
  value,
  onChange,
  min,
  max,
  placeholder = "Seleccionar fecha",
  allowClear = true,
  className,
  ...props
}: DatePickerPopoverProps) {
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        className={cn("picker-trigger", className)}
        {...props}
      >
        <span className={cn("truncate", !value && "text-base-content/50")}>
          {value ? format(toDate(value), "dd/MM/yyyy") : placeholder}
        </span>
        <CalendarDaysIcon
          aria-hidden="true"
          className="text-base-content/50 size-4 shrink-0"
        />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Elegir fecha"
        className="picker-content z-[70] max-h-[var(--radix-popover-content-available-height)] w-72 max-w-[calc(100vw-1.5rem)] min-w-0 overflow-y-auto"
      >
        <DatePicker
          value={value}
          min={min}
          max={max}
          onChange={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
        {allowClear && value ? (
          <div className="border-secondary/25 border-t p-2">
            <button
              type="button"
              className="btn btn-ghost btn-sm w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Quitar fecha
            </button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}

/**
 * Day picker with the date written out ("Jueves 19 de noviembre") and the
 * monthly calendar. Always has a value: there is no empty state to clear.
 */
export function MonthlyDatePicker({
  value,
  onChange,
  className,
  ...props
}: Omit<
  ComponentProps<typeof PopoverTrigger>,
  "value" | "onChange" | "children" | "defaultValue"
> & {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const date = toDate(value);
  const pattern =
    date.getFullYear() === new Date().getFullYear()
      ? "EEEE d 'de' MMMM"
      : "EEEE d 'de' MMMM 'de' yyyy";
  const label = format(date, pattern, { locale: es });
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        type="button"
        className={cn(
          "group bg-base-100 border-base-300 rounded-field data-[state=open]:border-chart-bar data-[state=open]:ring-primary/30 flex h-10 items-center gap-2.5 border px-3 text-sm transition-shadow data-[state=open]:ring-3",
          className,
        )}
        {...props}
      >
        <CalendarDaysIcon
          aria-hidden="true"
          className="text-primary-ink size-4.5 shrink-0"
        />
        <span className="min-w-0 flex-1 truncate text-left first-letter:uppercase">
          {label}
        </span>
        <ChevronDownIcon
          aria-hidden="true"
          className="text-base-content/70 size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180"
        />
      </PopoverTrigger>
      <PopoverContent
        align="end"
        sideOffset={8}
        collisionPadding={12}
        aria-label="Elegir fecha"
        className="border-base-300 rounded-box z-[70] max-w-[calc(100vw-1.5rem)] border bg-white shadow-xl"
      >
        <DatePicker
          variant="monthly"
          value={value}
          onChange={(next) => {
            onChange(next);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function FormDatePicker<T extends FieldValues>({
  control,
  name,
  ...props
}: Omit<DatePickerPopoverProps, "value" | "onChange" | "name"> & {
  control: Control<T>;
  name: FieldPathByValue<T, string>;
}) {
  const { field, fieldState } = useController({ control, name });
  return (
    <DatePickerPopover
      {...props}
      name={field.name}
      ref={field.ref}
      onBlur={field.onBlur}
      value={typeof field.value === "string" ? field.value : ""}
      onChange={field.onChange}
      aria-invalid={fieldState.invalid || props["aria-invalid"]}
    />
  );
}

export function FormDateTimePicker<T extends FieldValues>({
  control,
  name,
  id,
  className,
  timeLabel = "Hora del turno (de este dispositivo)",
  ...props
}: Omit<
  DatePickerPopoverProps,
  "value" | "onChange" | "name" | "min" | "max"
> & {
  timeLabel?: string;
  control: Control<T>;
  name: FieldPathByValue<T, string>;
}) {
  const { field, fieldState } = useController({ control, name });
  const [date = "", time = ""] =
    typeof field.value === "string" ? field.value.split("T") : [];
  const invalid = fieldState.invalid || props["aria-invalid"];
  return (
    <div className={cn("flex min-w-0 gap-2", className)}>
      <DatePickerPopover
        {...props}
        id={id}
        ref={field.ref}
        onBlur={field.onBlur}
        className="min-w-0 flex-1"
        allowClear={false}
        value={date}
        onChange={(next) => field.onChange(next + "T" + time)}
        aria-invalid={invalid}
      />
      <Input
        type="time"
        aria-label={timeLabel}
        aria-describedby={props["aria-describedby"]}
        aria-invalid={invalid}
        className="w-28 shrink-0"
        value={time}
        onBlur={field.onBlur}
        onChange={(event) => field.onChange(date + "T" + event.target.value)}
      />
    </div>
  );
}
