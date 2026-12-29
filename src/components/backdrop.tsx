import { cn } from "@/lib/cn";

/**
 * Decorative sunrise with paw prints behind the application views and the
 * onboarding. The parent needs `relative isolate`, so it stays behind the
 * content; it is out of the accessibility tree and pointer events.
 */
export function ViewBackdrop({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "view-backdrop pointer-events-none absolute inset-0 -z-10",
        className,
      )}
    />
  );
}
