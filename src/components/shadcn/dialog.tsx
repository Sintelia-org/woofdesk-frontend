"use client";

import * as RadixDialog from "@radix-ui/react-dialog";
import {
  type ComponentPropsWithoutRef,
  type ElementRef,
  type Ref,
} from "react";
import { XIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import type { WithChildren, WithClassName } from "@/lib/types";

export type DialogTypes = keyof typeof borderColor;
const borderColor = {
  default: "border-secondary/40",
  danger: "border-error",
  info: "border-info",
  success: "border-success",
  warning: "border-warning",
};
// The awning on top of every dialog takes the dialog type's color.
const awningColor: Record<DialogTypes, string> = {
  default: "",
  danger: "[--awning-color:var(--color-error)]",
  info: "[--awning-color:var(--color-info)]",
  success: "[--awning-color:var(--color-success)]",
  warning: "[--awning-color:var(--color-warning)]",
};

const Dialog = RadixDialog.Root;
const DialogTrigger = RadixDialog.Trigger;

const DialogCloseButton = RadixDialog.Close;

type DialogContentProps = ComponentPropsWithoutRef<
  typeof RadixDialog.Content
> & {
  contentClassName?: string;
  locked?: boolean;
  ref?: Ref<ElementRef<typeof RadixDialog.Content>>;
  showXButton?: boolean;
  type?: DialogTypes;
};

function DialogContent({
  children,
  className,
  contentClassName,
  locked = false,
  ref,
  showXButton = false,
  type = "default",
  ...props
}: DialogContentProps) {
  return (
    <RadixDialog.Portal>
      {/* No backdrop blur: a full-screen backdrop-filter is recomputed on
          every frame anything moves (scrolling the dialog, a button's hover
          spring, a pulsing skeleton behind it), which made dialogs stutter. */}
      <RadixDialog.Overlay className="bg-neutral/65 fixed inset-0 z-50 focus-visible:outline-none" />
      <RadixDialog.Content
        ref={ref}
        className={cn(
          "fixed inset-x-0 top-1/2 z-50 mx-auto flex w-full max-w-2xl -translate-y-1/2 justify-center px-4 focus:outline-none focus-visible:outline-none",
          className,
        )}
        {...props}
      >
        <div
          data-slot="dialog-panel"
          className={cn(
            borderColor[type],
            "bg-base-100 relative flex max-h-[calc(100dvh-2rem)] min-h-0 w-full flex-col overflow-hidden rounded-2xl border shadow-2xl",
            contentClassName,
          )}
        >
          <div
            aria-hidden="true"
            className={cn(
              "awning shrink-0 [--awning-band:10px] [--awning-r:8px]",
              awningColor[type],
            )}
          />
          {children}

          {showXButton && !locked ? (
            <RadixDialog.Close className="text-base-content/55 hover:bg-base-200 hover:text-base-content absolute top-8 right-4 flex size-9 cursor-pointer items-center justify-center rounded-sm">
              <XIcon className="size-5" />
              <span className="sr-only">Cerrar</span>
            </RadixDialog.Close>
          ) : null}
        </div>
      </RadixDialog.Content>
    </RadixDialog.Portal>
  );
}

const DialogHeader = ({
  children,
  className,
}: WithChildren & WithClassName) => {
  return (
    <div
      data-slot="dialog-header"
      className={cn(
        "flex shrink-0 flex-col gap-2 px-6 py-5 text-center sm:px-7 sm:text-left",
        className,
      )}
    >
      {children}
    </div>
  );
};

const DialogTitle = ({ children, className }: WithChildren & WithClassName) => {
  return (
    <RadixDialog.Title
      className={cn("text-base-content pr-8 text-2xl font-bold", className)}
    >
      {children}
    </RadixDialog.Title>
  );
};

const DialogDescription = ({
  children,
  className,
}: WithChildren & WithClassName) => {
  return (
    <RadixDialog.Description
      className={cn("text-base-content/70 text-sm", className)}
    >
      {children}
    </RadixDialog.Description>
  );
};

const DialogBody = ({ children, className }: WithChildren & WithClassName) => (
  <div
    data-slot="dialog-body"
    className={cn(
      "min-h-0 w-full flex-1 overflow-y-auto overscroll-contain px-6 py-5 sm:px-7",
      className,
    )}
  >
    {children}
  </div>
);

const DialogFooter = ({
  children,
  className,
}: WithChildren & WithClassName) => {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "border-base-300 w-full shrink-0 border-t px-6 py-4 sm:px-7",
        className,
      )}
    >
      {children}
    </div>
  );
};

export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogBody,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogCloseButton,
};
