"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShowerHeadIcon } from "lucide-react";
import { GeneralHeader } from "@/components/header";
import { SearchToolbar, ActionButtons } from "@/components/entity-ui";
import { AppearGroup, AppearItem } from "@/components/appear";
import { InfoNote } from "@/components/banner";
import { TableWorking, type TableColumn } from "@/components/table";
import { ServiceModal } from "@/components/modals/services";
import { getServices } from "@/features/services/requests";
import type { Service } from "@/features/services/schemas";
import { useSession } from "@/features/session/session.client";
import type { ServerError } from "@/lib/types";

const PAGE_SIZE = 20;

export default function ServicesPage() {
  const session = useSession();
  const [filter, setFilter] = useState("");
  const [page, setPage] = useState(1);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [serviceToUpdate, setServiceToUpdate] = useState<Service>();
  const servicesQuery = useQuery<
    Awaited<ReturnType<typeof getServices>>,
    ServerError
  >({
    queryKey: ["services", session.data?.orgId, filter],
    queryFn: () => getServices(filter),
    enabled: !!session.data,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const canWrite = session.data?.role === "ADMIN";
  const columns: TableColumn<Service>[] = [
    { label: "Servicio", key: "name", width: "1fr" },
    {
      label: "Descripción",
      key: "info",
      render: (service) =>
        service.info ? (
          <span className="line-clamp-2">{service.info}</span>
        ) : (
          "—"
        ),
      width: "2fr",
    },
    ...(canWrite
      ? [
          {
            label: "Acciones",
            key: "actions",
            sortable: false,
            render: (service: Service) => (
              <ActionButtons onEdit={() => setServiceToUpdate(service)} />
            ),
            width: "90px",
          },
        ]
      : []),
  ];
  return (
    <AppearGroup className="grid-page flex h-full min-h-0 min-w-0 flex-col gap-4 overflow-hidden p-4 sm:p-6 lg:p-8">
      <GeneralHeader
        title="Servicios"
        Svg={ShowerHeadIcon}
        count={servicesQuery.data?.length}
        description="Un catálogo de cuidados pensado para cada mascota. El precio se define al agendar."
        button={
          canWrite
            ? {
                text: "Agregar servicio",
                onClick: () => setIsCreateModalOpen(true),
              }
            : undefined
        }
      />
      <SearchToolbar
        value={filter}
        onChange={(value) => {
          setFilter(value);
          setPage(1);
        }}
        placeholder="Buscar servicio…"
      />
      <InfoNote className="max-w-3xl">
        El precio de cada servicio se define al agendar el turno.
      </InfoNote>
      <AppearItem className="min-h-0 min-w-0 flex-1 overflow-hidden">
        <TableWorking<Service>
          fixedLastColumn={canWrite}
          ariaLabel="Catálogo de servicios"
          itemLabel="servicios"
          addButtonLabel="Agregar servicio"
          searchInput={filter}
          emptySign="Sin servicios"
          emptyText="Agregá tus servicios para poder sumarlos a cada turno."
          columns={columns}
          data={servicesQuery.data?.slice(
            (page - 1) * PAGE_SIZE,
            page * PAGE_SIZE,
          )}
          loading={servicesQuery.isPending}
          error={servicesQuery.error}
          pagination={{
            page,
            limit: PAGE_SIZE,
            total: servicesQuery.data?.length ?? 0,
            setPage,
          }}
          onAdd={canWrite ? () => setIsCreateModalOpen(true) : undefined}
        />
      </AppearItem>
      {isCreateModalOpen ? (
        <ServiceModal isOpen onClose={() => setIsCreateModalOpen(false)} />
      ) : null}
      {serviceToUpdate ? (
        <ServiceModal
          isOpen
          service={serviceToUpdate}
          onClose={() => setServiceToUpdate(undefined)}
        />
      ) : null}
    </AppearGroup>
  );
}
