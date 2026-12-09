"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ContactRoundIcon,
  InfoIcon,
  PawPrintIcon,
  PencilIcon,
  SearchIcon,
  UserMinusIcon,
  UserPlusIcon,
  UsersIcon,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { DebouncedInput } from "@/components/forms";
import { ClientModal } from "@/components/modals/clients";
import { EmployeeModal } from "@/components/modals/employees";
import { PetModal } from "@/components/modals/pets";
import { UserModal } from "@/components/modals/users";
import { getClients } from "@/features/clients/requests";
import type { Client } from "@/features/clients/schemas";
import { getEmployees } from "@/features/employees/requests";
import type { Employee } from "@/features/employees/schemas";
import { getPets } from "@/features/pets/requests";
import { sizeLabels, type Pet } from "@/features/pets/schemas";
import { initials, roleLabels } from "@/features/shared/format";
import { getUsers } from "@/features/users/requests";
import type { User } from "@/features/users/schemas";
import { apiClient } from "@/lib/http/client";
import { cn } from "@/lib/cn";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";
import {
  AddButton,
  EmptyRow,
  ListShell,
  StepHeading,
  Tally,
} from "./onboarding-steps";

// Lists for the Team and Clients steps, as in the onboarding design: one row
// per person, with edit and a confirm-in-place for removing. "Removing" is
// deactivating: the backend never deletes people, and keeps their history.

// The onboarding is about a salon that is just starting: one page of up to
// 100 rows (the backend maximum) covers it.
const LIST_SIZE = 100;

const avatarTones = [
  "bg-primary/30",
  "bg-accent",
  "bg-secondary/45",
  "bg-base-300",
] as const;

const roleTones: Record<string, string> = {
  ADMIN: "bg-neutral text-neutral-content",
  RECEPTIONIST: "bg-accent text-accent-content",
  GROOMER: "bg-primary/20 text-primary-ink",
};

function RolePill({ role }: { role: string }) {
  return (
    <span
      className={cn(
        "shrink-0 rounded-full px-2.5 py-1 text-xs font-bold",
        roleTones[role] ?? "bg-base-200",
      )}
    >
      {roleLabels[role] ?? role}
    </span>
  );
}

function Avatar({ name, tone }: { name: string; tone: number }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-9.5 shrink-0 items-center justify-center rounded-full text-[13px] font-bold",
        avatarTones[tone % avatarTones.length],
      )}
    >
      {initials(name)}
    </span>
  );
}

function IconButton({
  Icon,
  label,
  onClick,
}: {
  Icon: LucideIcon;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      className="text-base-content/70 hover:bg-base-200 hover:text-base-content flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-lg"
    >
      <Icon aria-hidden="true" className="size-4.5" />
    </button>
  );
}

/** A row turned into "¿Desactivar a …?" with its two actions. */
function ConfirmRow({
  text,
  detail,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  text: string;
  detail: string;
  pending: boolean;
  error?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <div
      role="alert"
      className="bg-primary/10 flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5 py-3 pr-3 pl-4"
    >
      <span className="flex min-w-0 flex-col gap-0.5">
        <span className="font-bold">{text}</span>
        <span className="text-base-content/70 text-sm text-balance">
          {error ?? detail}
        </span>
      </span>
      <span className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={pending}
          className="hover:bg-base-100 min-h-11 cursor-pointer rounded-md px-4 text-sm font-semibold"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={pending}
          className="bg-primary-ink text-base-100 min-h-11 cursor-pointer rounded-md px-5 text-sm font-bold disabled:cursor-wait disabled:opacity-70"
        >
          {pending ? "Desactivando…" : "Desactivar"}
        </button>
      </span>
    </div>
  );
}

/** Deactivates a user, employee or client, refreshing every list it is in. */
function useDeactivate(
  orgId: number,
  entity: "users" | "employees" | "clients",
  done: () => void,
) {
  const queryClient = useQueryClient();
  return useMutation<unknown, ServerError, { id: number; name: string }>({
    mutationFn: ({ id }) => apiClient.post(`/api/${entity}/${id}/deactivate`),
    onSuccess: async (_, { name }) => {
      const related =
        entity === "clients" ? ["clients", "pets"] : ["users", "employees"];
      for (const key of related)
        await queryClient.invalidateQueries({ queryKey: [key, orgId] });
      if (entity === "clients")
        await queryClient.invalidateQueries({
          queryKey: ["appointments", orgId],
        });
      toast.success(`${name} desactivado`);
      done();
    },
  });
}

function LoadingRows() {
  return (
    <>
      {[0, 1].map((row) => (
        <li key={row} className="flex items-center gap-3 px-4 py-3">
          <span className="bg-base-300/70 size-9.5 animate-pulse rounded-full" />
          <span className="flex flex-1 flex-col gap-2">
            <span className="bg-base-300/70 h-3.5 w-40 animate-pulse rounded-full" />
            <span className="bg-base-300/50 h-3 w-56 animate-pulse rounded-full" />
          </span>
        </li>
      ))}
    </>
  );
}

// ── Team ──────────────────────────────────────────────────────────────────
type TeamModal =
  | { kind: "user"; user?: User }
  | { kind: "employee"; employee?: Employee };

export function TeamStep({
  orgId,
  me,
}: {
  orgId: number;
  me: { id: number; name: string };
}) {
  const [modal, setModal] = useState<TeamModal>();
  const [confirming, setConfirming] = useState<string>();
  const usersQuery = useQuery<
    Awaited<ReturnType<typeof getUsers>>,
    ServerError
  >({
    queryKey: ["users", orgId, "onboarding-list"],
    queryFn: () => getUsers({ page: 0, size: LIST_SIZE, active: true }),
  });
  const employeesQuery = useQuery<
    Awaited<ReturnType<typeof getEmployees>>,
    ServerError
  >({
    queryKey: ["employees", orgId, "onboarding-list"],
    queryFn: () => getEmployees({ page: 0, size: LIST_SIZE, active: true }),
  });
  const deactivateUser = useDeactivate(orgId, "users", () =>
    setConfirming(undefined),
  );
  const deactivateEmployee = useDeactivate(orgId, "employees", () =>
    setConfirming(undefined),
  );
  const users = (usersQuery.data?.content ?? []).filter((u) => u.id !== me.id);
  const employees = employeesQuery.data?.content ?? [];
  const others = users.length;

  return (
    <div className="flex flex-col gap-10">
      <StepHeading title="¿Quiénes trabajan con vos?">
        Cada persona entra con su propio mail. El rol define qué puede ver y qué
        puede cambiar.
      </StepHeading>

      <section aria-labelledby="team-users" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="team-users" className="font-bold">
              Con acceso al sistema
            </h2>
            <p aria-live="polite" className="mt-1.5">
              <Tally Icon={UsersIcon} count={others + 1}>
                {others === 0
                  ? "persona con acceso: vos"
                  : "personas con acceso, con vos"}
              </Tally>
            </p>
          </div>
          <AddButton
            Icon={UserPlusIcon}
            onClick={() => setModal({ kind: "user" })}
          >
            Agregar persona
          </AddButton>
        </div>
        <ListShell className="max-h-80">
          <li className="bg-base-200/40 flex min-h-16 items-center gap-3 py-2.5 pr-2 pl-4">
            <span
              aria-hidden="true"
              className="bg-neutral text-primary flex size-9.5 shrink-0 items-center justify-center rounded-full text-xs font-bold"
            >
              Vos
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="truncate font-semibold">{me.name}</span>
              <span className="text-base-content/70 text-sm">
                Creaste la cuenta, tenés acceso a todo
              </span>
            </span>
            <RolePill role="ADMIN" />
            <span
              aria-hidden="true"
              className="hidden w-23 shrink-0 sm:block"
            />
          </li>
          {usersQuery.isPending ? <LoadingRows /> : null}
          {users.map((user) => {
            const key = `user-${user.id}`;
            return (
              <li key={user.id}>
                {confirming === key ? (
                  <ConfirmRow
                    text={`¿Desactivar a ${user.name}?`}
                    detail="Pierde el acceso a WoofDesk. Podés reactivarla desde Configuración."
                    pending={deactivateUser.isPending}
                    error={
                      deactivateUser.error
                        ? getErrorMessage(deactivateUser.error)
                        : undefined
                    }
                    onCancel={() => {
                      deactivateUser.reset();
                      setConfirming(undefined);
                    }}
                    onConfirm={() =>
                      deactivateUser.mutate({ id: user.id, name: user.name })
                    }
                  />
                ) : (
                  <div className="flex min-h-16 items-center gap-3 py-2.5 pr-2 pl-4">
                    <Avatar name={user.name} tone={user.id} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-semibold">
                        {user.name}
                      </span>
                      <span className="text-base-content/70 truncate text-sm">
                        {user.email}
                      </span>
                    </span>
                    <RolePill role={user.role} />
                    <span className="flex shrink-0 gap-1">
                      <IconButton
                        Icon={PencilIcon}
                        label={`Editar a ${user.name}`}
                        onClick={() => setModal({ kind: "user", user })}
                      />
                      <IconButton
                        Icon={UserMinusIcon}
                        label={`Desactivar a ${user.name}`}
                        onClick={() => {
                          deactivateUser.reset();
                          setConfirming(key);
                        }}
                      />
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ListShell>

        <div className="bg-secondary/20 border-secondary/40 flex w-full items-center gap-3 rounded-md border p-2">
          <InfoIcon className="text-base-content/70 size-5 min-w-5" />
          <p className="text-base-content/70 w-full text-sm text-balance">
            Cada persona nueva entra con la contraseña inicial que le des, y
            después la cambia desde Mi cuenta.
          </p>
        </div>
      </section>

      <div className="bg-secondary/60 h-px w-full" />

      <section aria-labelledby="team-staff" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="team-staff" className="font-bold">
              Personal que atiende turnos
            </h2>
            <p className="text-base-content/70 text-sm text-balance">
              Puede tener una cuenta vinculada o no entrar nunca al sistema.
            </p>
          </div>
          <AddButton onClick={() => setModal({ kind: "employee" })}>
            Agregar al personal
          </AddButton>
        </div>
        <ListShell className="max-h-80">
          {employeesQuery.isPending ? <LoadingRows /> : null}
          {employeesQuery.isSuccess && employees.length === 0 ? (
            <EmptyRow title="Todavía no cargaste personal">
              Sumá a quienes bañan, cortan y secan, aunque no usen WoofDesk.
            </EmptyRow>
          ) : null}
          {employees.map((employee) => {
            const key = `employee-${employee.id}`;
            return (
              <li key={employee.id}>
                {confirming === key ? (
                  <ConfirmRow
                    text={`¿Desactivar a ${employee.name}?`}
                    detail="Deja de aparecer en el personal. Su historial se conserva."
                    pending={deactivateEmployee.isPending}
                    error={
                      deactivateEmployee.error
                        ? getErrorMessage(deactivateEmployee.error)
                        : undefined
                    }
                    onCancel={() => {
                      deactivateEmployee.reset();
                      setConfirming(undefined);
                    }}
                    onConfirm={() =>
                      deactivateEmployee.mutate({
                        id: employee.id,
                        name: employee.name,
                      })
                    }
                  />
                ) : (
                  <div className="flex min-h-16 items-center gap-3 py-2.5 pr-2 pl-4">
                    <Avatar name={employee.name} tone={employee.id + 1} />
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate font-semibold">
                        {employee.name}
                      </span>
                      <span className="text-base-content/70 truncate text-sm">
                        {employee.userEmail
                          ? `Con cuenta: ${employee.userEmail}`
                          : (employee.phone ?? "Sin cuenta en el sistema")}
                      </span>
                    </span>
                    <RolePill role={employee.role} />
                    <span className="flex shrink-0 gap-1">
                      <IconButton
                        Icon={PencilIcon}
                        label={`Editar a ${employee.name}`}
                        onClick={() => setModal({ kind: "employee", employee })}
                      />
                      <IconButton
                        Icon={UserMinusIcon}
                        label={`Desactivar a ${employee.name}`}
                        onClick={() => {
                          deactivateEmployee.reset();
                          setConfirming(key);
                        }}
                      />
                    </span>
                  </div>
                )}
              </li>
            );
          })}
        </ListShell>
      </section>

      {modal?.kind === "user" ? (
        <UserModal
          isOpen
          user={modal.user}
          onClose={() => setModal(undefined)}
        />
      ) : null}
      {modal?.kind === "employee" ? (
        <EmployeeModal
          isOpen
          employee={modal.employee}
          onClose={() => setModal(undefined)}
        />
      ) : null}
    </div>
  );
}

// ── Clients ───────────────────────────────────────────────────────────────
const pawSizes: Record<string, string> = {
  SMALL: "size-3",
  MEDIUM: "size-3.5",
  LARGE: "size-4",
  GIANT: "size-4.5",
};

type ClientModalState = { kind: "client"; client?: Client } | { kind: "pet" };

export function ClientsStep({ orgId }: { orgId: number }) {
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState<ClientModalState>();
  const [confirming, setConfirming] = useState<number>();
  const clientsQuery = useQuery<
    Awaited<ReturnType<typeof getClients>>,
    ServerError
  >({
    queryKey: ["clients", orgId, "onboarding-list", search],
    queryFn: () =>
      getClients({
        page: 0,
        size: LIST_SIZE,
        active: true,
        search: search || undefined,
      }),
    placeholderData: (previous) => previous,
  });
  const petsQuery = useQuery<Awaited<ReturnType<typeof getPets>>, ServerError>({
    queryKey: ["pets", orgId, "onboarding-list"],
    queryFn: () => getPets({ page: 0, size: LIST_SIZE, active: true }),
  });
  const deactivate = useDeactivate(orgId, "clients", () =>
    setConfirming(undefined),
  );
  const clients = clientsQuery.data?.content ?? [];
  const petsByClient = new Map<number, Pet[]>();
  for (const pet of petsQuery.data?.content ?? [])
    petsByClient.set(pet.clientId, [
      ...(petsByClient.get(pet.clientId) ?? []),
      pet,
    ]);
  const totalClients = clientsQuery.data?.totalElements ?? 0;
  const totalPets = petsQuery.data?.totalElements ?? 0;

  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Tus clientes y sus perros">
        Cargá los que ya tenés con sus perros, o sumalos de a poco a medida que
        agendás turnos.
      </StepHeading>
      <div className="flex flex-wrap items-center gap-2.5">
        <label className="input flex h-9 min-w-0 flex-[1_1_15rem] items-center gap-2 bg-white">
          <SearchIcon
            aria-hidden="true"
            className="text-base-content/60 size-4.5 shrink-0"
          />
          <span className="sr-only">Buscar cliente o teléfono</span>
          <DebouncedInput
            type="search"
            value={search}
            onChange={setSearch}
            placeholder="Buscar cliente o teléfono"
            className="w-full min-w-0"
          />
        </label>
        <AddButton
          Icon={PawPrintIcon}
          onClick={() => setModal({ kind: "pet" })}
          disabled={totalClients === 0 && !search}
        >
          Agregar perro
        </AddButton>
        <AddButton onClick={() => setModal({ kind: "client" })}>
          Agregar cliente
        </AddButton>
      </div>

      <ListShell className="max-h-96">
        {clientsQuery.isPending ? <LoadingRows /> : null}
        {clientsQuery.isError ? (
          <EmptyRow title="No se pudieron cargar los clientes">
            {getErrorMessage(clientsQuery.error)}
          </EmptyRow>
        ) : null}
        {clientsQuery.isSuccess && clients.length === 0 ? (
          search ? (
            <EmptyRow title={`No encontramos “${search}”`}>
              Probá con otro nombre o teléfono, o agregalo como cliente nuevo.
            </EmptyRow>
          ) : (
            <EmptyRow title="Todavía no cargaste clientes">
              Agregá a quienes ya vienen. Para agendar un turno necesitás un
              cliente con al menos un perro.
            </EmptyRow>
          )
        ) : null}
        {clients.map((client) => {
          const pets = petsByClient.get(client.id) ?? [];
          return (
            <li key={client.id}>
              {confirming === client.id ? (
                <ConfirmRow
                  text={`¿Desactivar a ${client.name}?`}
                  detail="Deja de aparecer al agendar. Sus turnos quedan en el historial y podés reactivarlo desde Clientes."
                  pending={deactivate.isPending}
                  error={
                    deactivate.error
                      ? getErrorMessage(deactivate.error)
                      : undefined
                  }
                  onCancel={() => {
                    deactivate.reset();
                    setConfirming(undefined);
                  }}
                  onConfirm={() =>
                    deactivate.mutate({ id: client.id, name: client.name })
                  }
                />
              ) : (
                <div className="flex min-h-16 flex-wrap items-center gap-x-3.5 gap-y-2 py-2.5 pr-2 pl-4">
                  <span
                    aria-hidden="true"
                    className="bg-primary/20 flex size-9.5 shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
                  >
                    {initials(client.name)}
                  </span>
                  <span className="flex min-w-0 flex-[1_1_10rem] flex-col gap-0.5">
                    <span className="truncate font-semibold">
                      {client.name}
                    </span>
                    <span className="text-base-content/70 text-sm tabular-nums">
                      {client.phone}
                    </span>
                  </span>
                  <ul
                    aria-label={`Perros de ${client.name}`}
                    className="flex min-w-0 flex-[2_1_13rem] flex-wrap gap-1.5"
                  >
                    {pets.length === 0 ? (
                      <li className="text-base-content/60 text-sm">
                        Sin perros cargados
                      </li>
                    ) : (
                      pets.map((pet) => (
                        <li
                          key={pet.id}
                          className="bg-base-200 flex items-center gap-1.5 rounded-full px-2.5 py-1 text-sm"
                        >
                          <PawPrintIcon
                            aria-hidden="true"
                            fill="currentColor"
                            className={cn(
                              "text-primary-ink shrink-0",
                              pawSizes[pet.size ?? ""] ?? "size-3.5",
                            )}
                          />
                          <span className="font-semibold">{pet.name}</span>
                          {pet.size ? (
                            <span className="text-base-content/70">
                              {sizeLabels[pet.size]}
                            </span>
                          ) : null}
                        </li>
                      ))
                    )}
                  </ul>
                  <span className="ml-auto flex shrink-0 gap-1">
                    <IconButton
                      Icon={PencilIcon}
                      label={`Editar a ${client.name}`}
                      onClick={() => setModal({ kind: "client", client })}
                    />
                    <IconButton
                      Icon={UserMinusIcon}
                      label={`Desactivar a ${client.name}`}
                      onClick={() => {
                        deactivate.reset();
                        setConfirming(client.id);
                      }}
                    />
                  </span>
                </div>
              )}
            </li>
          );
        })}
      </ListShell>
      <p
        aria-live="polite"
        className="flex flex-wrap items-center gap-x-6 gap-y-2"
      >
        <Tally Icon={ContactRoundIcon} count={totalClients}>
          {totalClients === 0
            ? search
              ? "Ningún cliente encontrado"
              : "Todavía no hay clientes"
            : `${totalClients === 1 ? "cliente" : "clientes"}${search ? (totalClients === 1 ? " encontrado" : " encontrados") : ""}`}
        </Tally>
        <Tally Icon={PawPrintIcon} count={totalPets}>
          {totalPets === 0
            ? "Todavía no hay perros"
            : totalPets === 1
              ? "perro en total"
              : "perros en total"}
        </Tally>
      </p>

      {modal?.kind === "client" ? (
        <ClientModal
          isOpen
          client={modal.client}
          onClose={() => setModal(undefined)}
        />
      ) : null}
      {modal?.kind === "pet" ? (
        <PetModal isOpen onClose={() => setModal(undefined)} />
      ) : null}
    </div>
  );
}
