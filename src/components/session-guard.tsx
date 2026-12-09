"use client";
import { useEffect, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "@/features/session/session.client";
import {
  goesToLogin,
  needsOrganization,
} from "@/features/session/session.common";
import { LoadingScreen } from "@/components/loading";
import { ErrorState } from "@/components/error";
// Guards the view area only: the layout renders the navigation outside it, so
// a failed /me (network, server or schema error) keeps the shell usable.
export function SessionGuard({ children }: { children: ReactNode }) {
  const session = useSession();
  const router = useRouter();
  const { org } = useParams<{ org: string }>();
  const unauthorized = goesToLogin(session.error, Boolean(session.data));
  // Until the organization exists the API rejects almost every request, so
  // the person goes to the onboarding instead of a screen full of errors.
  const mustOnboard = session.data ? needsOrganization(session.data) : false;
  useEffect(() => {
    if (unauthorized) router.replace("/login");
    else if (session.data && mustOnboard)
      router.replace(`/${session.data.orgId}/onboarding`);
    else if (session.data && org !== String(session.data.orgId))
      router.replace(`/${session.data.orgId}/dashboard`);
  }, [unauthorized, mustOnboard, session.data, org, router]);
  if (session.isPending || unauthorized || mustOnboard)
    return <LoadingScreen />;
  if (session.isError)
    return (
      <div className="h-full overflow-y-auto p-4 sm:p-6 lg:p-8">
        <ErrorState
          error={session.error}
          retrying={session.isFetching}
          retry={() => {
            void session.refetch();
          }}
        />
      </div>
    );
  if (!session.data || org !== String(session.data.orgId))
    return <LoadingScreen />;
  return children;
}
