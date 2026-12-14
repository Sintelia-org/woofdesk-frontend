"use client";

import type { ReactNode } from "react";
import type { UseMutationResult } from "@tanstack/react-query";
import type { LucideIcon } from "lucide-react";

import { ErrorAlert, LoadableButton } from "@/components/forms";
import {
  Dialog,
  DialogContent,
  DialogBody,
  DialogFooter,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  type DialogTypes,
} from "@/components/shadcn/dialog";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";

export type ModalProps = {
  children: ReactNode;
  className?: string;
  closeOnOutsideClick?: boolean;
  contentClassName?: string;
  description?: ReactNode;
  footer?: ReactNode;
  /** Centered above the title; the header centers with it. */
  icon?: ReactNode;
  isOpen: boolean;
  locked?: boolean;
  onClose?: () => void;
  title: ReactNode;
  type?: DialogTypes;
};

export function Modal({
  children,
  className,
  closeOnOutsideClick = true,
  contentClassName,
  description,
  footer,
  icon,
  isOpen,
  locked = false,
  onClose,
  title,
  type,
}: ModalProps) {
  return (
    <Dialog
      modal
      onOpenChange={(open) => {
        if (!open && !locked) onClose?.();
      }}
      open={isOpen}
    >
      <DialogContent
        className={className}
        contentClassName={contentClassName}
        locked={locked}
        onEscapeKeyDown={(event) => {
          if (locked) event.preventDefault();
        }}
        onInteractOutside={(event) => {
          if (locked || !closeOnOutsideClick) event.preventDefault();
        }}
        showXButton={Boolean(onClose)}
        type={type}
      >
        <DialogHeader
          className={cn(
            icon && "items-center gap-3 text-center sm:text-center",
          )}
        >
          {icon}
          <DialogTitle className={cn(icon && "pr-0")}>{title}</DialogTitle>
          <DialogDescription className="sr-only">
            {description ?? title}
          </DialogDescription>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {footer ? <DialogFooter>{footer}</DialogFooter> : null}
      </DialogContent>
    </Dialog>
  );
}

/** The record an alert modal acts on: name, detail and an optional right side. */
export function ModalSummary({
  aside,
  asideDetail,
  children,
  detail,
  title,
}: {
  aside?: ReactNode;
  asideDetail?: ReactNode;
  /** Extra row under the summary, separated by a dashed line. */
  children?: ReactNode;
  detail?: ReactNode;
  title: ReactNode;
}) {
  return (
    <div className="border-base-300 bg-base-200/60 rounded-box border text-left">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="text-base-content truncate font-bold">{title}</p>
          {detail ? <p className="truncate text-xs">{detail}</p> : null}
        </div>
        {aside ? (
          <div className="shrink-0 text-right">
            <p className="text-base-content font-semibold tabular-nums">
              {aside}
            </p>
            {asideDetail ? (
              <p className="text-xs first-letter:uppercase">{asideDetail}</p>
            ) : null}
          </div>
        ) : null}
      </div>
      {children ? (
        <div className="border-base-300 flex items-center justify-between gap-3 border-t border-dashed px-4 py-2.5">
          {children}
        </div>
      ) : null}
    </div>
  );
}

export function DeleteModal({
  contentClassName,
  type = "danger",
  ...props
}: ModalProps) {
  return (
    <Modal
      {...props}
      contentClassName={cn("text-center", contentClassName)}
      type={type}
    />
  );
}

// Success and warning use their ink step: white text on the base colors does
// not reach 4.5:1.
const buttonClasses = {
  danger: "btn-error text-error-content",
  default: "btn-primary",
  info: "btn-info text-info-content",
  success:
    "border-success-ink bg-success-ink text-success-content hover:bg-success-ink/90",
  warning:
    "border-warning-ink bg-warning-ink text-warning-content hover:bg-warning-ink/90",
} satisfies Record<DialogTypes, string>;

const iconTones = {
  danger: "bg-error/10 text-error-ink ring-error/5",
  default: "bg-primary/15 text-primary-ink ring-primary/5",
  info: "bg-info/15 text-info-ink ring-info/5",
  success: "bg-success/15 text-success-ink ring-success/5",
  warning: "bg-warning/15 text-warning-ink ring-warning/5",
} satisfies Record<DialogTypes, string>;

type AlertWithMutationModalProps<T> = {
  buttonText: string;
  /** Label of the dismiss button; change it when "Cancelar" is ambiguous. */
  cancelText?: string;
  children?: ReactNode;
  className?: string;
  data: T;
  description: ReactNode;
  disabled?: boolean;
  icon?: LucideIcon;
  isOpen: boolean;
  // Any error: getErrorMessage reads API errors and client-side rule errors alike.
  mutation: UseMutationResult<unknown, Error, T, unknown>;
  onClose: () => void;
  title: string;
  type?: DialogTypes;
};

export function AlertWithMutationModal<T>({
  buttonText,
  cancelText = "Cancelar",
  children,
  className,
  data,
  description,
  disabled,
  icon: Icon,
  isOpen,
  mutation,
  onClose,
  title,
  type = "danger",
}: AlertWithMutationModalProps<T>) {
  function handleClose() {
    mutation.reset();
    onClose();
  }

  return (
    <DeleteModal
      className={className}
      description={description}
      icon={
        Icon ? (
          <span
            aria-hidden="true"
            className={cn(
              "flex size-14 items-center justify-center rounded-full ring-8",
              iconTones[type],
            )}
          >
            <Icon className="size-7" />
          </span>
        ) : undefined
      }
      isOpen={isOpen}
      locked={mutation.isPending}
      onClose={handleClose}
      title={title}
      type={type}
      footer={
        <div className="mx-auto grid w-full max-w-sm grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            className="btn btn-outline btn-sm"
            disabled={mutation.isPending}
            onClick={handleClose}
            type="button"
          >
            {cancelText}
          </button>

          <LoadableButton
            className={cn("btn-sm", buttonClasses[type])}
            disabled={disabled}
            isPending={mutation.isPending}
            onClick={() => mutation.mutate(data)}
            type="button"
          >
            {buttonText}
          </LoadableButton>
        </div>
      }
    >
      {children ? (
        <div className="text-base-content/70 -mt-2 mb-3 w-full text-center text-sm">
          {children}
        </div>
      ) : null}

      <ErrorAlert
        className="mb-3 text-left"
        message={
          mutation.isError
            ? getErrorMessage(mutation.error, "No se pudo completar la acción.")
            : undefined
        }
        onClick={mutation.reset}
      />
    </DeleteModal>
  );
}
