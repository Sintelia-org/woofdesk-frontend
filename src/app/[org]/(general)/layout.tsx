import { NavigationViewport } from "@/components/layout/route-navigation";
import type { ReactNode } from "react";
import { SystemNavigation } from "@/components/layout/system-navigation";
import { ViewBackdrop } from "@/components/backdrop";
import { SessionGuard } from "@/components/session-guard";
export default function GeneralLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden lg:flex-row">
      <SystemNavigation />
      {/* isolate keeps the backdrop behind every view. */}
      <main className="relative isolate min-h-0 min-w-0 flex-1 overflow-hidden">
        <ViewBackdrop />
        <NavigationViewport>
          <SessionGuard>{children}</SessionGuard>
        </NavigationViewport>
      </main>
    </div>
  );
}
