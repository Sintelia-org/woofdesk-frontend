"use client";
import { AppearItem } from "@/components/appear";
import { SelectInput } from "@/components/select-input";
import {
  EyeIcon,
  PencilIcon,
  PowerIcon,
  Trash2Icon,
  SearchIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { DebouncedInput } from "@/components/forms";
import { Button } from "@/components/shadcn/button";
import { cn } from "@/lib/cn";
export function SearchToolbar({
  value,
  onChange,
  placeholder,
  children,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  children?: ReactNode;
}) {
  return (
    <AppearItem className="search-toolbar border-base-300 bg-base-100 rounded-box flex shrink-0 flex-wrap items-center gap-3 border p-3">
      <label className="input flex h-11 w-full items-center gap-2 sm:max-w-sm">
        <SearchIcon
          aria-hidden="true"
          className="text-base-content/45 size-4"
        />
        <span className="sr-only">{placeholder}</span>
        <DebouncedInput
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          className="w-full min-w-0 text-sm"
        />
      </label>
      {children}
    </AppearItem>
  );
}
// Full class names per tone so Tailwind can detect them statically.
const statusDotTones = {
  success: { ring: "bg-success/10", dot: "bg-success" },
  error: { ring: "bg-error/10", dot: "bg-error" },
  neutral: { ring: "bg-neutral/10", dot: "bg-neutral" },
} as const;

function StatusDot({ tone }: { tone: keyof typeof statusDotTones }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-3.5 shrink-0 items-center justify-center rounded-full",
        statusDotTones[tone].ring,
      )}
    >
      <span className={cn("size-1.5 rounded-full", statusDotTones[tone].dot)} />
    </span>
  );
}

const activeFilterOptions = [
  { value: "all", label: "Todos", icon: <StatusDot tone="neutral" /> },
  { value: "true", label: "Activos", icon: <StatusDot tone="success" /> },
  { value: "false", label: "Inactivos", icon: <StatusDot tone="error" /> },
];

export function ActiveFilter({
  value,
  onChange,
  totals,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Records in each state, whatever the search. Views without a summary
      endpoint leave it out. */
  totals?: { active: number; inactive: number };
}) {
  const counts: Record<string, number | undefined> = {
    all: totals && totals.active + totals.inactive,
    true: totals?.active,
    false: totals?.inactive,
  };
  return (
    <SelectInput
      aria-label="Filtrar por estado"
      label="Estado"
      className="h-11 sm:w-64"
      value={value}
      onValueChange={onChange}
      options={activeFilterOptions.map((option) => ({
        ...option,
        count: counts[option.value],
      }))}
    />
  );
}
/** Active/inactive state of a record: a dot and a label in a pill, as in every table. */
export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
        active
          ? "bg-success/15 text-success-ink"
          : "bg-error/10 text-error-ink",
      )}
    >
      <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
      {active ? "Activo" : "Inactivo"}
    </span>
  );
}

const rowAction = "text-base-content/65 hover:text-base-content";

export function ActionButtons({
  onView,
  onEdit,
  onToggle,
  active,
  onDelete,
}: {
  onView?: () => void;
  onEdit?: () => void;
  onToggle?: () => void;
  active?: boolean;
  onDelete?: () => void;
}) {
  return (
    <div className="flex justify-end gap-0.5">
      {onView ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Ver ficha"
          title="Ver ficha"
          className={rowAction}
          onClick={onView}
        >
          <EyeIcon aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      {onEdit ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Editar registro"
          title="Editar"
          className={rowAction}
          onClick={onEdit}
        >
          <PencilIcon aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      {onToggle ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label={active ? "Desactivar registro" : "Reactivar registro"}
          title={active ? "Desactivar" : "Reactivar"}
          className={rowAction}
          onClick={onToggle}
        >
          <PowerIcon aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
      {onDelete ? (
        <Button
          size="icon-sm"
          variant="ghost"
          aria-label="Eliminar registro"
          title="Eliminar"
          className="text-base-content/65 hover:text-error-ink"
          onClick={onDelete}
        >
          <Trash2Icon aria-hidden="true" className="size-4" />
        </Button>
      ) : null}
    </div>
  );
}
