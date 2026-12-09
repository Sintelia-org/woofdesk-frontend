"use client";

import { redirect } from "next/navigation";
import { ErrorState } from "@/components/error";
import { LoadingScreen } from "@/components/loading";
import { useSession } from "@/features/session/session.client";
import { goesToLogin, homeHref } from "@/features/session/session.common";

// Entry point: waits for /me before choosing a destination, so a signed-in
// person never sees the login form on the way to their dashboard. No session,
// or no answer from the API, leads to the login.
export default function Home() {
  const session = useSession();
  if (session.data) redirect(homeHref(session.data));
  if (goesToLogin(session.error, false)) redirect("/login");
  if (session.isError)
    return (
      <div className="bg-base-200 flex min-h-screen items-center justify-center p-6">
        <ErrorState
          className="w-full max-w-2xl"
          error={session.error}
          retrying={session.isFetching}
          retry={() => {
            void session.refetch();
          }}
        />
      </div>
    );
  return <LoadingScreen />;
}
