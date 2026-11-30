"use client";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import {
  isSectionNavigation,
  useActivePathname,
  useNavigationPending,
} from "@/components/layout/route-navigation";
import { SettingsTabSkeleton } from "@/components/skeletons";

// Moving between tabs keeps the header and tabs on screen (see
// NavigationViewport); only the tab's content gives way to its skeleton.
export function SettingsContent({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const targetPathname = useActivePathname();
  const pending =
    useNavigationPending() && isSectionNavigation(pathname, targetPathname);
  return (
    <div
      className="relative min-h-0 min-w-0 flex-1"
      aria-busy={pending || undefined}
    >
      <div
        className="h-full min-h-0"
        inert={pending || undefined}
        style={pending ? { visibility: "hidden" } : undefined}
      >
        {children}
      </div>
      {pending ? (
        <div className="absolute inset-0">
          <SettingsTabSkeleton pathname={targetPathname} />
        </div>
      ) : null}
    </div>
  );
}
