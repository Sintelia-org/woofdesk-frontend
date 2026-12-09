"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CalendarPlusIcon,
  CheckIcon,
  ChevronLeftIcon,
  LogOutIcon,
  PawPrintIcon,
  ScissorsIcon,
  StoreIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BubbleCluster, PawTrail } from "@/components/backdrop";
import { ErrorState } from "@/components/error";
import { ErrorAlert } from "@/components/forms";
import { LoadingScreen } from "@/components/loading";
import { Button } from "@/components/shadcn/button";
import { getClients } from "@/features/clients/requests";
import { getEmployees } from "@/features/employees/requests";
import { getPets } from "@/features/pets/requests";
import { getServices } from "@/features/services/requests";
import { useLogout, useSession } from "@/features/session/session.client";
import {
  goesToLogin,
  type OnboardingStatus,
  type WhoamI,
} from "@/features/session/session.common";
import { getUsers } from "@/features/users/requests";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";
import {
  DoneStep,
  FirstAppointmentStep,
  GenericStep,
  ORGANIZATION_FORM_ID,
  OrganizationStep,
  ServicesStep,
} from "./onboarding-steps";
import { ClientsStep, TeamStep } from "./onboarding-people";
import {
  completeOnboardingStep,
  createOrganization,
  getOrganization,
  skipAllOnboardingSteps,
  updateOrganization,
} from "./requests";
import type { OrganizationInput } from "./schemas";
import { deviceTimezone, timezoneLabel } from "./timezones";

const ORGANIZATION = "organization";
const DONE = "done";

// Screen copy for the optional steps the backend lists. A key the backend
// adds later still shows, with its own name and a generic body.
const stepCopy: Record<
  string,
  { title: string; hint: string; Icon: LucideIcon }
> = {
  services: { title: "Servicios", hint: "Lo que ofrecen", Icon: ScissorsIcon },
  team: { title: "Equipo", hint: "Quién trabaja con vos", Icon: UsersIcon },
  clients: { title: "Clientes", hint: "Y sus perros", Icon: PawPrintIcon },
  first_appointment: {
    title: "Primer turno",
    hint: "La agenda en marcha",
    Icon: CalendarPlusIcon,
  },
};

/** /[org]/onboarding: the admin's setup, outside the application shell. */
export function OnboardingPage() {
  const session = useSession();
  const router = useRouter();
  const { org } = useParams<{ org: string }>();
  const unauthorized = goesToLogin(session.error, Boolean(session.data));
  // Only the admin has an onboarding; everyone else goes to the dashboard.
  const misplaced =
    session.data &&
    (!session.data.onboarding || org !== String(session.data.orgId));
  useEffect(() => {
    if (unauthorized) router.replace("/login");
    else if (session.data && misplaced)
      router.replace(
        session.data.onboarding
          ? `/${session.data.orgId}/onboarding`
          : `/${session.data.orgId}/dashboard`,
      );
  }, [unauthorized, misplaced, session.data, router]);

  if (session.isError && !session.data && !unauthorized)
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
  if (!session.data?.onboarding || misplaced) return <LoadingScreen />;
  return (
    <OnboardingFlow
      session={session.data}
      onboarding={session.data.onboarding}
    />
  );
}

function firstPending(onboarding: OnboardingStatus) {
  if (!onboarding.organizationCreated) return ORGANIZATION;
  return onboarding.steps.find((step) => !step.done)?.key ?? DONE;
}

function OnboardingFlow({
  session,
  onboarding,
}: {
  session: WhoamI;
  onboarding: OnboardingStatus;
}) {
  const queryClient = useQueryClient();
  const logout = useLogout();
  const orgId = session.orgId;
  const created = onboarding.organizationCreated;
  const [current, setCurrent] = useState(() => firstPending(onboarding));
  const [draftName, setDraftName] = useState<string>();

  const order = [ORGANIZATION, ...onboarding.steps.map((s) => s.key), DONE];
  const index = order.indexOf(current);
  const step = onboarding.steps.find((s) => s.key === current);
  const go = (next: string) => {
    setCurrent(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const goNext = () => go(order[Math.min(index + 1, order.length - 1)]);

  const saveStatus = (status: OnboardingStatus) =>
    queryClient.setQueryData<WhoamI>(["session"], (old) =>
      old ? { ...old, onboarding: status } : old,
    );

  // Everything below needs the organization: before it exists the API
  // answers 403 ORGANIZATION_REQUIRED.
  const organizationQuery = useQuery({
    queryKey: ["organization", orgId],
    queryFn: getOrganization,
    enabled: created,
  });
  const servicesQuery = useQuery({
    queryKey: ["services", orgId, "all"],
    queryFn: () => getServices(),
    enabled: created,
  });
  const usersQuery = useQuery({
    queryKey: ["users", orgId, "onboarding"],
    queryFn: () => getUsers({ page: 0, size: 1 }),
    enabled: created,
  });
  const employeesQuery = useQuery({
    queryKey: ["employees", orgId, "onboarding"],
    queryFn: () => getEmployees({ page: 0, size: 1 }),
    enabled: created,
  });
  const clientsQuery = useQuery({
    queryKey: ["clients", orgId, "onboarding"],
    queryFn: () => getClients({ page: 0, size: 1 }),
    enabled: created,
  });
  const petsQuery = useQuery({
    queryKey: ["pets", orgId, "onboarding"],
    queryFn: () => getPets({ page: 0, size: 1 }),
    enabled: created,
  });
  const counts = {
    services: servicesQuery.data?.length ?? 0,
    // The admin is a user too; the team step counts the others.
    users: Math.max((usersQuery.data?.totalElements ?? 1) - 1, 0),
    employees: employeesQuery.data?.totalElements ?? 0,
    clients: clientsQuery.data?.totalElements ?? 0,
    pets: petsQuery.data?.totalElements ?? 0,
  };

  const saveOrganization = useMutation<unknown, ServerError, OrganizationInput>(
    {
      mutationFn: async (data) => {
        if (!created) {
          const result = await createOrganization(data);
          saveStatus(result.onboarding);
          return;
        }
        await updateOrganization(data);
      },
      onSuccess: async () => {
        await queryClient.invalidateQueries({ queryKey: ["session"] });
        await queryClient.invalidateQueries({
          queryKey: ["organization", orgId],
        });
        goNext();
      },
    },
  );
  const complete = useMutation<OnboardingStatus, ServerError, string>({
    mutationFn: completeOnboardingStep,
    onSuccess: (status) => {
      saveStatus(status);
      goNext();
    },
  });
  const skipAll = useMutation<OnboardingStatus, ServerError, void>({
    mutationFn: skipAllOnboardingSteps,
    onSuccess: (status) => {
      saveStatus(status);
      go(DONE);
    },
  });
  const pending =
    saveOrganization.isPending || complete.isPending || skipAll.isPending;
  const error = saveOrganization.error ?? complete.error ?? skipAll.error;

  const advance = () => {
    // Both completing and skipping mark the step as done on the server.
    if (step && !step.done) complete.mutate(step.key);
    else goNext();
  };

  const doneCount =
    (created ? 1 : 0) + onboarding.steps.filter((s) => s.done).length;
  const total = onboarding.steps.length + 1;
  const rail = order.map((key, position) => {
    const optional = onboarding.steps.find((s) => s.key === key);
    const copy = stepCopy[key];
    return {
      key,
      number: position + 1,
      title:
        key === ORGANIZATION
          ? "Tu peluquería"
          : key === DONE
            ? "¡Listo!"
            : (copy?.title ?? optional?.name ?? key),
      hint:
        key === ORGANIZATION
          ? "Nombre y zona horaria"
          : key === DONE
            ? "A dar turnos"
            : (copy?.hint ?? ""),
      done:
        key === ORGANIZATION
          ? created
          : key === DONE
            ? doneCount === total
            : Boolean(optional?.done),
      locked: !created && key !== ORGANIZATION,
    };
  });

  const orgName = draftName?.trim() || session.orgName;
  const timezone = organizationQuery.data?.timezone ?? deviceTimezone();

  return (
    <div className="bg-base-100 text-base-content relative flex min-h-screen flex-col overflow-hidden">
      <PawTrail className="text-secondary/30 pointer-events-none absolute bottom-10 left-6 hidden lg:block" />
      <BubbleCluster className="pointer-events-none absolute right-8 bottom-8 hidden lg:block" />

      <header className="border-base-300 bg-base-100/90 relative z-10 border-b">
        <div className="mx-auto flex max-w-340 flex-wrap items-center justify-between gap-x-6 gap-y-3 px-4 py-3.5 sm:px-6">
          <Image
            src="/brand/woofdesk-logo.webp"
            alt="WoofDesk"
            width={1820}
            height={356}
            priority
            className="h-8 w-auto"
          />
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <div className="flex items-center gap-3">
              <span className="text-base-content/70 text-sm">
                {doneCount} de {total} pasos hechos
              </span>
              <ol aria-hidden="true" className="flex items-center gap-1.5">
                {rail.slice(0, total).map((item, position) => (
                  <li
                    key={item.key}
                    style={{ rotate: `${position % 2 ? 12 : -12}deg` }}
                  >
                    <PawPrintIcon
                      className={cn(
                        "size-5",
                        item.done
                          ? "fill-primary text-primary-ink"
                          : "text-base-content/30",
                      )}
                    />
                  </li>
                ))}
              </ol>
            </div>
            {created ? (
              <Link
                href={`/${orgId}/dashboard`}
                className="text-primary-ink text-sm font-semibold hover:underline"
              >
                Terminar más tarde
              </Link>
            ) : (
              <button
                type="button"
                onClick={() => logout.mutate()}
                disabled={logout.isPending}
                className="text-base-content/70 hover:text-base-content flex cursor-pointer items-center gap-1.5 text-sm font-semibold"
              >
                <LogOutIcon aria-hidden="true" className="size-4" />
                Cerrar sesión
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="relative z-10 mx-auto grid w-full max-w-340 flex-1 items-start gap-7 px-4 pt-8 pb-12 sm:px-6 lg:grid-cols-[15rem_minmax(0,1fr)] xl:grid-cols-[15rem_minmax(0,1fr)_20rem]">
        {/* Phones get a one-line progress; the full rail would push the
            step below the fold. */}
        <div className="flex flex-wrap items-center justify-between gap-2 lg:hidden">
          <p className="text-sm">
            <span className="text-base-content/70">
              Paso {index + 1} de {order.length}:
            </span>{" "}
            <span className="font-semibold">{rail[index]?.title}</span>
          </p>
          {created && doneCount < total ? (
            <button
              type="button"
              onClick={() => skipAll.mutate()}
              disabled={pending}
              className="text-base-content/70 cursor-pointer text-xs font-semibold underline-offset-2 hover:underline"
            >
              Omitir todos los pasos
            </button>
          ) : null}
        </div>
        <nav
          aria-label="Pasos de la configuración"
          className="hidden flex-col gap-4 lg:flex"
        >
          <ol className="flex flex-col gap-1">
            {rail.map((item) => {
              const active = item.key === current;
              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => go(item.key)}
                    disabled={item.locked || pending}
                    aria-current={active ? "step" : undefined}
                    className={cn(
                      "flex min-h-14 w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                      active
                        ? "border-neutral bg-white"
                        : "hover:bg-base-200 border-transparent",
                      item.locked
                        ? "cursor-not-allowed opacity-55"
                        : "cursor-pointer",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold",
                        item.done
                          ? "border-neutral bg-neutral text-primary"
                          : active
                            ? "border-primary bg-primary text-neutral"
                            : "border-base-content/30",
                      )}
                    >
                      {item.done ? (
                        <>
                          <CheckIcon aria-hidden="true" className="size-4" />
                          <span className="sr-only">Hecho:</span>
                        </>
                      ) : (
                        item.number
                      )}
                    </span>
                    <span className="flex flex-col gap-0.5 pt-0.5">
                      <span className="text-sm font-semibold">
                        {item.title}
                      </span>
                      {item.hint ? (
                        <span className="text-base-content/70 text-xs">
                          {item.hint}
                        </span>
                      ) : null}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
          <p className="text-base-content/70 px-3 text-xs leading-relaxed text-balance">
            {created
              ? "Cada paso se guarda al seguir. Podés salir y retomarlo cuando quieras."
              : "Lo único obligatorio es crear tu peluquería. El resto lo podés hacer después."}
          </p>
          {created && doneCount < total ? (
            <button
              type="button"
              onClick={() => skipAll.mutate()}
              disabled={pending}
              className="text-base-content/70 hover:text-base-content cursor-pointer self-start px-3 text-xs font-semibold underline-offset-2 hover:underline"
            >
              Omitir todos los pasos
            </button>
          ) : null}
        </nav>

        <main className="border-base-300 shadow-neutral/10 min-w-0 overflow-hidden rounded-2xl border bg-white shadow-lg">
          <div aria-hidden="true" className="awning shrink-0" />
          <div className="flex flex-col gap-7 px-5 pt-6 pb-8 sm:px-9">
            {current === ORGANIZATION ? (
              <OrganizationStep
                key={organizationQuery.data ? "loaded" : "new"}
                created={created}
                defaults={{
                  name: created
                    ? (organizationQuery.data?.name ?? session.orgName)
                    : "",
                  timezone:
                    organizationQuery.data?.timezone ?? deviceTimezone(),
                }}
                onSubmit={(data) => saveOrganization.mutate(data)}
                onNameChange={setDraftName}
              />
            ) : current === DONE ? (
              <DoneStep
                orgId={orgId}
                orgName={session.orgName}
                rows={[
                  { label: "Peluquería creada", done: created },
                  ...onboarding.steps.map((s) => ({
                    label: s.name,
                    done: s.done,
                  })),
                ]}
              />
            ) : current === "services" ? (
              <ServicesStep orgId={orgId} services={servicesQuery.data ?? []} />
            ) : current === "team" ? (
              <TeamStep
                orgId={orgId}
                me={{ id: session.userId, name: session.userName }}
              />
            ) : current === "clients" ? (
              <ClientsStep orgId={orgId} />
            ) : current === "first_appointment" ? (
              <FirstAppointmentStep
                pets={counts.pets}
                done={Boolean(step?.done)}
                onCreated={() => complete.mutate("first_appointment")}
                onGoToClients={() => go("clients")}
              />
            ) : (
              <GenericStep name={step?.name ?? current} />
            )}

            <ErrorAlert
              message={error ? getErrorMessage(error) : undefined}
              onClick={() => {
                saveOrganization.reset();
                complete.reset();
                skipAll.reset();
              }}
            />

            {current !== DONE ? (
              <div className="border-base-200 flex flex-wrap items-center justify-between gap-3 border-t pt-6">
                <div>
                  {index > 0 ? (
                    <button
                      type="button"
                      onClick={() => go(order[index - 1])}
                      disabled={pending}
                      className="hover:bg-base-200 flex min-h-12 cursor-pointer items-center gap-1.5 rounded-md px-3.5 font-semibold"
                    >
                      <ChevronLeftIcon
                        aria-hidden="true"
                        className="size-4.5"
                      />
                      Volver
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  {step && !step.done ? (
                    <button
                      type="button"
                      onClick={advance}
                      disabled={pending}
                      className="text-base-content/70 hover:text-base-content min-h-9 cursor-pointer rounded-md px-4 font-semibold"
                    >
                      Omitir por ahora
                    </button>
                  ) : null}
                  {current === ORGANIZATION ? (
                    <Button
                      type="submit"
                      form={ORGANIZATION_FORM_ID}
                      variant="neutral"
                      loading={saveOrganization.isPending}
                      disabled={pending}
                      className="min-h-9 px-6 font-bold"
                    >
                      {created ? "Guardar y seguir" : "Crear mi peluquería"}
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="neutral"
                      onClick={advance}
                      loading={complete.isPending}
                      disabled={pending}
                      className="min-h-9 px-6 font-bold"
                    >
                      {index === order.length - 2 ? "Terminar" : "Continuar"}
                    </Button>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </main>

        <OnboardingPreview
          current={current}
          created={created}
          orgName={orgName || "Tu peluquería"}
          timezone={timezoneLabel(timezone)}
          services={servicesQuery.data?.map((s) => s.name) ?? []}
          counts={counts}
          steps={onboarding.steps}
        />
      </div>
    </div>
  );
}

const plural = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

/** "Así va quedando tu peluquería": a live summary of what is set up. */
function OnboardingPreview({
  current,
  created,
  orgName,
  timezone,
  services,
  counts,
  steps,
}: {
  current: string;
  created: boolean;
  orgName: string;
  timezone: string;
  services: string[];
  counts: { users: number; employees: number; clients: number; pets: number };
  steps: OnboardingStatus["steps"];
}) {
  const appointmentDone = steps.find(
    (s) => s.key === "first_appointment",
  )?.done;
  const rows = [
    {
      key: "services",
      Icon: ScissorsIcon,
      title: "Servicios",
      value:
        services.length === 0 ? "Sin cargar" : `${services.length} en la lista`,
    },
    {
      key: "team",
      Icon: UsersIcon,
      title: "Equipo",
      value: `${plural(counts.users, "usuario", "usuarios")}, ${counts.employees} en el personal`,
    },
    {
      key: "clients",
      Icon: PawPrintIcon,
      title: "Clientes",
      value: `${plural(counts.clients, "cliente", "clientes")}, ${plural(counts.pets, "mascota", "mascotas")}`,
    },
    {
      key: "first_appointment",
      Icon: CalendarPlusIcon,
      title: "Agenda",
      value: appointmentDone ? "Primer turno agendado" : "Sin turnos todavía",
    },
  ];
  return (
    <aside
      aria-label="Así va quedando tu peluquería"
      className="bg-neutral text-neutral-content relative flex flex-col gap-3.5 overflow-hidden rounded-2xl p-6 lg:col-span-2 xl:col-span-1"
    >
      <PawPrintIcon
        aria-hidden="true"
        className="text-primary/10 absolute -top-10 -right-12 size-56 rotate-12"
        fill="currentColor"
      />
      <p className="text-secondary relative text-sm">
        Así va quedando tu peluquería
      </p>
      <section
        aria-label="Datos del local"
        className={cn(
          "bg-base-200 text-base-content relative flex flex-col gap-1.5 rounded-3xl py-4.5 pr-4.5 pl-12 transition-[outline-color]",
          "outline-2 outline-offset-4",
          current === ORGANIZATION ? "outline-primary" : "outline-transparent",
        )}
      >
        <span
          aria-hidden="true"
          className="bg-neutral ring-secondary absolute top-1/2 left-4.5 size-3.5 -translate-y-1/2 rounded-full ring-3"
        />
        <p className="text-2xl leading-tight font-bold tracking-tight wrap-break-word">
          {orgName}
        </p>
        <p className="text-base-content/70 flex items-center gap-1.5 text-xs">
          <StoreIcon aria-hidden="true" className="size-3.5" />
          {timezone}
        </p>
      </section>
      <ul className="relative flex flex-col gap-2">
        {rows.map((row) => (
          <li
            key={row.key}
            className={cn(
              "flex items-center gap-3 rounded-xl border px-3.5 py-3 transition-colors",
              current === row.key
                ? "border-primary bg-neutral-content/10"
                : "border-neutral-content/10",
              !created && "opacity-50",
            )}
          >
            <row.Icon
              aria-hidden="true"
              className="text-primary size-4.5 shrink-0"
            />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{row.title}</span>
              <span className="text-neutral-content/70 block text-xs">
                {created ? row.value : "Después de crear la peluquería"}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {created && services.length ? (
        <ul
          aria-label="Servicios cargados"
          className="relative flex flex-wrap gap-1.5"
        >
          {services.slice(0, 6).map((service) => (
            <li
              key={service}
              className="bg-primary text-neutral flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold"
            >
              <ScissorsIcon aria-hidden="true" className="size-3" />
              {service}
            </li>
          ))}
        </ul>
      ) : null}
    </aside>
  );
}
