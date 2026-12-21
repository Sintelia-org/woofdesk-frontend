import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";

import { cn } from "@/lib/cn";

/**
 * The one button convention: two heights, `md` (40px) for forms, modals and
 * standalone actions and `sm` (32px) for headers, toolbars and table or panel
 * rows, plus their square icon-only versions. The hover motion (spring tilt
 * and paw prints) comes from `.btn` in globals.css; the paws take the
 * variant's color, so pick the variant that matches what the action does.
 */
export const buttonVariants = cva(
  "btn inline-flex items-center justify-center gap-2 font-semibold",
  {
    variants: {
      variant: {
        default: "btn-primary",
        secondary: "btn-secondary",
        neutral: "btn-neutral",
        outline: "btn-outline",
        ghost: "btn-ghost",
        danger: "btn-error",
      },
      size: {
        sm: "btn-sm",
        md: "",
        icon: "btn-square",
        "icon-sm": "btn-sm btn-square",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  },
);

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> &
  VariantProps<typeof buttonVariants> & {
    loading?: boolean;
  };

export function Button({
  children,
  className,
  disabled,
  loading = false,
  size,
  variant,
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(buttonVariants({ size, variant }), className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? <span className="loading loading-spinner loading-sm" /> : null}
      {children}
    </button>
  );
}
