"use client";
import { Unset } from "@/components/grooming-marks";
import { FormDatePicker } from "@/components/date";
import { FormSelect } from "@/components/select-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BoneIcon,
  CakeIcon,
  CatIcon,
  CircleCheckBigIcon,
  CircleXIcon,
  DogIcon,
  MarsIcon,
  NotebookPenIcon,
  PawPrintIcon,
  RulerIcon,
  ScissorsIcon,
  ShieldCheckIcon,
  TriangleAlertIcon,
  UserRoundIcon,
  VenusIcon,
  WeightIcon,
  PowerIcon,
  PowerOffIcon,
  type LucideIcon,
} from "lucide-react";
import { useForm } from "react-hook-form";
import {
  DetailChip,
  DetailFact,
  DetailNote,
  DetailTitle,
} from "@/components/detail";
import { toast } from "sonner";
import {
  Modal,
  AlertWithMutationModal,
  ModalSummary,
} from "@/components/modal";
import { Field } from "@/components/shadcn/field";
import { Input } from "@/components/shadcn/input";
import { Textarea } from "@/components/shadcn/textarea";
import { RecordSelect } from "@/components/record-select";
import { ErrorAlert } from "@/components/forms";
import { FormActions } from "./form-actions";
import {
  petInputSchema,
  petSchema,
  speciesLabels,
  genderLabels,
  sizeLabels,
  furLabels,
  type Pet,
  type PetInput,
} from "@/features/pets/schemas";
import { getPet } from "@/features/pets/requests";
import { LoadingSpinner } from "@/components/loading";
import { getClients } from "@/features/clients/requests";
import { getBreeds } from "@/features/breeds/requests";
import { localDate } from "@/features/shared/format";
import { useSession } from "@/features/session/session.client";
import { apiClient } from "@/lib/http/client";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";
async function loadClients(search: string, page: number) {
  const result = await getClients({ search, page, size: 20, active: true });
  return {
    options: result.content.map((client) => ({
      id: client.id,
      label: `${client.name} (${client.phone})`,
    })),
    total: result.totalElements,
  };
}
export function PetModal({
  pet,
  isOpen,
  onClose,
}: {
  pet?: Pet;
  isOpen: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
  const breedsQuery = useQuery<
    Awaited<ReturnType<typeof getBreeds>>,
    ServerError
  >({
    queryKey: ["breeds", session.data?.orgId, "all"],
    queryFn: () => getBreeds(),
    retry: false,
  });
  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<PetInput>({
    resolver: zodResolver(petInputSchema),
    defaultValues: {
      clientId: pet?.clientId ?? 0,
      species: pet?.species ?? "DOG",
      breedId: pet?.breedId ?? null,
      name: pet?.name ?? "",
      gender: pet?.gender ?? null,
      size: pet?.size ?? null,
      fur: pet?.fur ?? null,
      birthdate: pet?.birthdate ?? "",
      weight: pet?.weight ?? null,
      allergy: pet?.allergy ?? false,
      info: pet?.info ?? "",
    },
  });
  const species = watch("species");
  const availableBreeds =
    breedsQuery.data?.filter((breed) => breed.species === species) ?? [];
  const mutation = useMutation<Pet, ServerError, PetInput>({
    mutationFn: async (data) => {
      const response = await apiClient.request({
        method: pet ? "PUT" : "POST",
        url: pet ? `/api/pets/${pet.id}` : "/api/pets",
        data: { ...data, birthdate: data.birthdate || null },
      });
      return petSchema.parse(response.data);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["pets", session.data?.orgId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["appointments", session.data?.orgId],
      });
      toast.success(pet ? "Cambios guardados" : "Mascota agregada");
      onClose();
    },
  });
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      locked={mutation.isPending}
      title={pet ? "Editar mascota" : "Agregar mascota"}
      footer={
        <FormActions
          form="pet-form"
          label={pet ? "Guardar cambios" : "Agregar mascota"}
          pending={mutation.isPending}
          error={mutation.error}
          onClose={onClose}
        />
      }
    >
      <form
        id="pet-form"
        className="modal-form grid gap-4 sm:grid-cols-2"
        noValidate
        onSubmit={handleSubmit((data) => {
          if (!mutation.isPending) mutation.mutate(data);
        })}
      >
        <Field
          htmlFor="pet-name"
          label="Nombre"
          required
          error={errors.name?.message}
        >
          <Input id="pet-name" {...register("name")} />
        </Field>
        <RecordSelect
          id="pet-client"
          label="Responsable"
          required
          entityName="clientes"
          queryKey={["clients", session.data?.orgId, "picker"]}
          loadOptions={loadClients}
          value={watch("clientId") || null}
          selectedLabel={pet?.clientName}
          onChange={(id) =>
            setValue("clientId", id ?? 0, { shouldValidate: true })
          }
          error={errors.clientId?.message}
        />
        <Field htmlFor="pet-species" label="Especie" required>
          <FormSelect
            id="pet-species"
            control={control}
            name="species"
            options={Object.entries(speciesLabels).map(([value, label]) => ({
              value,
              label,
            }))}
            onValueChange={() => setValue("breedId", null)}
          />
        </Field>
        <Field htmlFor="pet-breed" label="Raza" error={errors.breedId?.message}>
          <FormSelect
            id="pet-breed"
            entityName="razas"
            control={control}
            name="breedId"
            loading={breedsQuery.isPending}
            parseValue={(value) => (value ? Number(value) : null)}
            placeholder="Mestizo / Sin informar"
            options={
              availableBreeds.length
                ? [
                    { value: "", label: "Mestizo / Sin informar" },
                    ...availableBreeds.map((breed) => ({
                      value: String(breed.id),
                      label: breed.name,
                    })),
                  ]
                : []
            }
          />
        </Field>
        <Field htmlFor="pet-gender" label="Sexo">
          <FormSelect
            id="pet-gender"
            control={control}
            name="gender"
            parseValue={(value) => value || null}
            options={[
              { value: "", label: "Sin informar" },
              ...Object.entries(genderLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field htmlFor="pet-size" label="Tamaño">
          <FormSelect
            id="pet-size"
            control={control}
            name="size"
            parseValue={(value) => value || null}
            options={[
              { value: "", label: "Sin informar" },
              ...Object.entries(sizeLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field htmlFor="pet-fur" label="Manto">
          <FormSelect
            id="pet-fur"
            control={control}
            name="fur"
            parseValue={(value) => value || null}
            options={[
              { value: "", label: "Sin informar" },
              ...Object.entries(furLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field
          htmlFor="pet-birthdate"
          label="Fecha de nacimiento"
          error={errors.birthdate?.message}
        >
          <FormDatePicker
            id="pet-birthdate"
            control={control}
            name="birthdate"
            max={localDate()}
          />
        </Field>
        <Field
          htmlFor="pet-weight"
          label="Peso aproximado (kg)"
          error={errors.weight?.message}
        >
          <Input
            id="pet-weight"
            type="number"
            step="0.01"
            min="0.01"
            max="999.99"
            {...register("weight", {
              setValueAs: (value) =>
                value === "" || value === null ? null : Number(value),
            })}
          />
        </Field>
        <Field htmlFor="pet-allergy" label="Salud">
          <label className="flex h-10 items-center gap-3 text-sm">
            <input
              id="pet-allergy"
              type="checkbox"
              className="checkbox checkbox-sm checkbox-primary"
              {...register("allergy")}
            />
            Tiene alergias
          </label>
        </Field>
        <Field
          className="col-span-full"
          htmlFor="pet-info"
          label="Cuidados e información adicional"
          error={errors.info?.message}
        >
          <Textarea id="pet-info" {...register("info")} />
        </Field>
        {breedsQuery.isError ? (
          <ErrorAlert message={getErrorMessage(breedsQuery.error)} />
        ) : null}
      </form>
    </Modal>
  );
}
export function TogglePetModal({
  pet,
  isOpen,
  onClose,
}: {
  pet: Pet;
  isOpen: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const session = useSession();
  const mutation = useMutation<unknown, ServerError, number>({
    mutationFn: async (id) =>
      (
        await apiClient.post(
          `/api/pets/${id}/${pet.active ? "deactivate" : "activate"}`,
        )
      ).data,
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["pets", session.data?.orgId],
      });
      toast.success(pet.active ? "Mascota desactivada" : "Mascota reactivada");
      onClose();
    },
  });
  return (
    <AlertWithMutationModal
      isOpen={isOpen}
      onClose={onClose}
      mutation={mutation}
      data={pet.id}
      title={pet.active ? "Desactivar mascota" : "Reactivar mascota"}
      description="Cambiar el estado de la mascota"
      buttonText={pet.active ? "Desactivar mascota" : "Reactivar mascota"}
      icon={pet.active ? PowerOffIcon : PowerIcon}
      type={pet.active ? "warning" : "success"}
    >
      <div className="flex flex-col gap-4">
        <ModalSummary
          title={pet.name}
          detail={[pet.breedName, pet.clientName].filter(Boolean).join(" · ")}
        />
        <p className="text-balance">
          {pet.active
            ? "Deja de estar activa, pero su historial se conserva. Podés reactivarla cuando quieras."
            : "Vuelve a estar activa. Su historial se conserva."}
        </p>
      </div>
    </AlertWithMutationModal>
  );
}

export function PetDetailsModal({
  id,
  isOpen,
  onClose,
}: {
  id: number;
  isOpen: boolean;
  onClose: () => void;
}) {
  const session = useSession();
  const petQuery = useQuery<Awaited<ReturnType<typeof getPet>>, ServerError>({
    queryKey: ["pets", session.data?.orgId, "detail", id],
    queryFn: () => getPet(id),
    retry: false,
  });
  const pet = petQuery.data;
  const SpeciesIcon = speciesIcons[pet?.species ?? "OTHER"];
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <DetailTitle Icon={SpeciesIcon}>
          {pet ? pet.name : "Ficha de la mascota"}
        </DetailTitle>
      }
      description={pet ? `Ficha de ${pet.name}` : "Ficha de la mascota"}
    >
      {petQuery.isPending ? (
        <LoadingSpinner aria-label="Cargando ficha" />
      ) : petQuery.isError ? (
        <ErrorAlert message={getErrorMessage(petQuery.error)} />
      ) : pet ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <DetailChip Icon={UserRoundIcon} label="Responsable">
              {pet.clientName}
            </DetailChip>
            <DetailChip Icon={SpeciesIcon}>
              {speciesLabels[pet.species]}
            </DetailChip>
            <DetailChip
              Icon={pet.active ? CircleCheckBigIcon : CircleXIcon}
              tone={pet.active ? "success" : "error"}
            >
              {pet.active ? "Activo" : "Inactivo"}
            </DetailChip>
          </div>

          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <DetailFact Icon={BoneIcon} label="Raza" className="col-span-2">
              {pet.breedName || <Unset>Mestizo / Sin informar</Unset>}
            </DetailFact>
            <DetailFact
              Icon={
                pet.gender === "MALE"
                  ? MarsIcon
                  : pet.gender === "FEMALE"
                    ? VenusIcon
                    : PawPrintIcon
              }
              label="Sexo"
            >
              {pet.gender ? genderLabels[pet.gender] : <Unset />}
            </DetailFact>
            <DetailFact Icon={RulerIcon} label="Tamaño">
              {pet.size ? sizeLabels[pet.size] : <Unset />}
            </DetailFact>
            <DetailFact Icon={ScissorsIcon} label="Manto">
              {pet.fur ? furLabels[pet.fur] : <Unset />}
            </DetailFact>
            <DetailFact Icon={WeightIcon} label="Peso">
              {pet.weight !== null ? (
                `${pet.weight.toLocaleString("es-AR")} kg`
              ) : (
                <Unset />
              )}
            </DetailFact>
            <DetailFact
              Icon={CakeIcon}
              label="Nacimiento"
              className="col-span-2"
            >
              {pet.birthdate ? (
                <>
                  {birthdateFormat.format(
                    new Date(pet.birthdate + "T12:00:00"),
                  )}
                  <span className="text-base-content/60 font-normal">
                    {" "}
                    · {petAge(pet.birthdate)}
                  </span>
                </>
              ) : (
                <Unset />
              )}
            </DetailFact>
            <DetailFact
              Icon={pet.allergy ? TriangleAlertIcon : ShieldCheckIcon}
              label="Alergias"
              tone={pet.allergy ? "warning" : "default"}
              className="col-span-2 sm:col-span-1"
            >
              {pet.allergy ? "Sí" : "No"}
            </DetailFact>
          </dl>

          <DetailNote Icon={NotebookPenIcon} title="Cuidados e información">
            {pet.info || <Unset>Sin cuidados ni información cargados</Unset>}
          </DetailNote>
        </div>
      ) : null}
    </Modal>
  );
}

const speciesIcons = {
  DOG: DogIcon,
  CAT: CatIcon,
  OTHER: PawPrintIcon,
} satisfies Record<Pet["species"], LucideIcon>;

const birthdateFormat = new Intl.DateTimeFormat("es-AR", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

// Birthdates are calendar dates; noon keeps a DST shift from moving the day.
function petAge(birthdate: string) {
  const born = new Date(birthdate + "T12:00:00");
  const now = new Date();
  const months =
    (now.getFullYear() - born.getFullYear()) * 12 +
    now.getMonth() -
    born.getMonth() -
    (now.getDate() < born.getDate() ? 1 : 0);
  if (months < 1) return "menos de un mes";
  if (months < 12) return months === 1 ? "1 mes" : `${months} meses`;
  const years = Math.floor(months / 12);
  return years === 1 ? "1 año" : `${years} años`;
}
