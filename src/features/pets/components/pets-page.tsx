"use client";
import { Unset } from "@/components/grooming-marks";
import { AppearGroup, AppearItem } from "@/components/appear";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { PawPrintIcon } from "lucide-react";
import { GeneralHeader, PersonName } from "@/components/header";
import {
  SearchToolbar,
  ActiveFilter,
  StatusBadge,
  ActionButtons,
} from "@/components/entity-ui";
import {
  TableWorking,
  type TableColumn,
  type DataPerPage,
} from "@/components/table";
import {
  PetModal,
  TogglePetModal,
  PetDetailsModal,
} from "@/components/modals/pets";
import {
  PetsSummary,
  usePetsSummary,
} from "@/features/pets/components/pets-summary";
import { getPets } from "@/features/pets/requests";
import { type Pet, sizeLabels } from "@/features/pets/schemas";
import { useSession } from "@/features/session/session.client";

import { cn } from "@/lib/cn";
import type { ServerError } from "@/lib/types";

// Size chips go from the coolest tone to the warmest as the dog grows.
const sizeTones: Record<keyof typeof sizeLabels, string> = {
  SMALL: "bg-accent/30 text-success-ink",
  MEDIUM: "bg-secondary/35 text-warning-ink",
  LARGE: "bg-primary/20 text-primary-ink",
  GIANT: "bg-primary/35 text-primary-ink",
};

export function PetsPage() {
  const session = useSession();
  const orgId = session.data?.orgId;
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState<DataPerPage>(10);
  const [active, setActive] = useState("true");
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [detailId, setDetailId] = useState<number>();
  const [recordToUpdate, setRecordToUpdate] = useState<Pet>();
  const [recordToToggle, setRecordToToggle] = useState<Pet>();

  const canWrite =
    session.data?.role === "ADMIN" || session.data?.role === "RECEPTIONIST";
  const petsQuery = useQuery<Awaited<ReturnType<typeof getPets>>, ServerError>({
    queryKey: ["pets", orgId, page, limit, filter, active],
    queryFn: () =>
      getPets({
        page: page - 1,
        size: limit,
        search: filter || undefined,
        active: active === "all" ? undefined : active === "true",
      }),
    enabled: Boolean(orgId),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const totals = usePetsSummary().data;
  const columns: TableColumn<Pet>[] = [
    {
      label: "Nombre",
      key: "name",
      render: (item: Pet) => <PersonName name={item.name} />,
      width: "1.5fr",
    },
    {
      label: "Responsable",
      key: "clientName",
      render: (item: Pet) => item.clientName || "—",
      width: "1.5fr",
    },
    {
      label: "Raza",
      key: "breedName",
      render: (item: Pet) => item.breedName || "—",
      width: "1fr",
    },
    {
      label: "Tamaño",
      key: "size",
      render: (item: Pet) =>
        item.size ? (
          <span
            className={cn(
              "rounded-md px-2 py-0.5 text-xs font-semibold",
              sizeTones[item.size],
            )}
          >
            {sizeLabels[item.size]}
          </span>
        ) : (
          <Unset />
        ),
      width: "1fr",
    },
    {
      label: "Peso",
      key: "weight",
      render: (item: Pet) => (item.weight !== null ? `${item.weight} kg` : "—"),
      className: "tabular-nums",
      width: "1fr",
    },
    {
      label: "Estado",
      key: "active",
      render: (item) => <StatusBadge active={item.active} />,
      width: "100px",
    },
    {
      label: "Acciones",
      key: "actions",
      sortable: false,
      render: (item) => (
        <div className="flex items-center justify-end">
          <ActionButtons
            onView={() => setDetailId(item.id)}
            active={item.active}
            onEdit={canWrite ? () => setRecordToUpdate(item) : undefined}
            onToggle={canWrite ? () => setRecordToToggle(item) : undefined}
          />
        </div>
      ),
      // Three 32px buttons plus gaps and the cell's 14px side padding.
      width: "140px",
    },
  ];

  return (
    <AppearGroup className="grid-page flex h-full min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6 lg:p-8">
      <GeneralHeader
        title="Mascotas"
        Svg={PawPrintIcon}
        count={petsQuery.data?.totalElements}
        description="Cada mascota, con sus cuidados y su historia. Encontrá su ficha cuando la necesites."
        button={
          canWrite
            ? {
                text: "Agregar mascota",
                onClick: () => setIsCreateModalOpen(true),
              }
            : undefined
        }
      />
      <AppearItem className="shrink-0">
        <PetsSummary />
      </AppearItem>
      <SearchToolbar
        value={filter}
        placeholder="Buscar mascota…"
        onChange={(value) => {
          setFilter(value);
          setPage(1);
        }}
      >
        <ActiveFilter
          value={active}
          totals={totals}
          onChange={(value) => {
            setActive(value);
            setPage(1);
          }}
        />
      </SearchToolbar>
      <AppearItem className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <TableWorking<Pet>
          ariaLabel="Tabla de mascotas"
          itemLabel="mascotas"
          addButtonLabel="Agregar mascota"
          searchInput={filter}
          emptySign="Sin mascotas"
          columns={columns}
          data={petsQuery.data?.content}
          loading={petsQuery.isPending}
          error={petsQuery.error}
          pagination={{
            page,
            limit,
            total: petsQuery.data?.totalElements ?? 0,
            setPage,
            changeLimit: (value) => {
              setLimit(value);
              setPage(1);
            },
            showPageSize: true,
          }}
          onAdd={canWrite ? () => setIsCreateModalOpen(true) : undefined}
        />
      </AppearItem>
      {detailId ? (
        <PetDetailsModal
          isOpen
          id={detailId}
          onClose={() => setDetailId(undefined)}
        />
      ) : null}
      {isCreateModalOpen ? (
        <PetModal isOpen onClose={() => setIsCreateModalOpen(false)} />
      ) : null}
      {recordToUpdate ? (
        <PetModal
          isOpen
          pet={recordToUpdate}
          onClose={() => setRecordToUpdate(undefined)}
        />
      ) : null}
      {recordToToggle ? (
        <TogglePetModal
          isOpen
          pet={recordToToggle}
          onClose={() => setRecordToToggle(undefined)}
        />
      ) : null}
    </AppearGroup>
  );
}
