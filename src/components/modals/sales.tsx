"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { PlusIcon, ShoppingBagIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormDateTimePicker } from "@/components/date";
import { DetailTitle } from "@/components/detail";
import { ErrorState } from "@/components/error";
import { CalendarLeaf, RestingState, Unset } from "@/components/grooming-marks";
import {
  AlertWithMutationModal,
  Modal,
  ModalSummary,
} from "@/components/modal";
import { FormMoneyInput } from "@/components/money-input";
import { FormSelect } from "@/components/select-input";
import { Button } from "@/components/shadcn/button";
import { Field } from "@/components/shadcn/field";
import { Input } from "@/components/shadcn/input";
import { ListSkeleton } from "@/components/skeletons";
import { paymentLabels } from "@/features/appointments/schemas";
import {
  createSale,
  deleteSale,
  getMonthSales,
} from "@/features/sales/requests";
import {
  saleInputSchema,
  type NewSale,
  type Sale,
  type SaleInput,
} from "@/features/sales/schemas";
import { useSession } from "@/features/session/session.client";
import { appointmentDate, money } from "@/features/shared/format";
import type { ServerError } from "@/lib/types";
import { FormActions } from "./form-actions";

export function CreateSaleModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const orgId = useSession().data?.orgId;
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, dirtyFields },
  } = useForm<SaleInput>({
    resolver: zodResolver(saleInputSchema),
    defaultValues: {
      description: "",
      amount: Number.NaN,
      paymentMethod: null,
      soldAt: format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    },
  });
  const mutation = useMutation<Sale, ServerError, NewSale>({
    mutationFn: createSale,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sales", orgId] });
      toast.success("Venta registrada");
      onClose();
    },
  });
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      locked={mutation.isPending}
      title="Registrar venta"
      className="max-w-lg"
      footer={
        <FormActions
          form="sale-form"
          label="Registrar venta"
          pending={mutation.isPending}
          error={mutation.error}
          onClose={onClose}
        />
      }
    >
      <form
        id="sale-form"
        className="modal-form grid gap-x-4 gap-y-2 sm:grid-cols-2"
        noValidate
        onSubmit={handleSubmit((data) => {
          if (mutation.isPending) return;
          // An untouched time means "now", which the server sets.
          mutation.mutate(
            dirtyFields.soldAt ? data : { ...data, soldAt: undefined },
          );
        })}
      >
        <Field
          className="col-span-full"
          htmlFor="sale-description"
          label="Qué se vendió"
          required
          error={errors.description?.message}
        >
          <Input
            id="sale-description"
            maxLength={150}
            placeholder="Por ejemplo: shampoo, correa"
            {...register("description")}
          />
        </Field>
        <Field
          htmlFor="sale-amount"
          label="Monto"
          required
          error={errors.amount?.message}
        >
          <FormMoneyInput id="sale-amount" control={control} name="amount" />
        </Field>
        <Field htmlFor="sale-payment" label="Forma de pago">
          <FormSelect
            id="sale-payment"
            control={control}
            name="paymentMethod"
            parseValue={(value) => value || null}
            options={[
              { value: "", label: "Sin registrar" },
              ...Object.entries(paymentLabels).map(([value, label]) => ({
                value,
                label,
              })),
            ]}
          />
        </Field>
        <Field
          className="col-span-full"
          htmlFor="sale-date"
          label="Fecha y hora"
          error={errors.soldAt?.message}
        >
          <FormDateTimePicker
            id="sale-date"
            control={control}
            name="soldAt"
            timeLabel="Hora de la venta (de este dispositivo)"
          />
        </Field>
      </form>
    </Modal>
  );
}

function DeleteSaleModal({
  sale,
  isOpen,
  onClose,
}: {
  sale: Sale;
  isOpen: boolean;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const orgId = useSession().data?.orgId;
  const mutation = useMutation<unknown, ServerError, number>({
    mutationFn: deleteSale,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["sales", orgId] });
      toast.success("Venta eliminada");
      onClose();
    },
  });
  return (
    <AlertWithMutationModal
      isOpen={isOpen}
      onClose={onClose}
      mutation={mutation}
      data={sale.id}
      title="Eliminar venta"
      description="Eliminar la venta de forma permanente"
      buttonText="Eliminar venta"
      icon={Trash2Icon}
    >
      <div className="flex flex-col gap-4">
        <ModalSummary
          title={sale.description}
          detail={appointmentDate(sale.soldAt)}
          aside={money(sale.amount)}
        />
        <p className="text-balance">
          Deja de sumar en la ganancia del mes. Esta acción no se puede
          deshacer.
        </p>
      </div>
    </AlertWithMutationModal>
  );
}

/** The sales of a month ("yyyy-MM"), with registering and deleting. */
export function SalesModal({
  month,
  isOpen,
  onClose,
}: {
  month: string;
  isOpen: boolean;
  onClose: () => void;
}) {
  const session = useSession();
  const orgId = session.data?.orgId;
  const isAdmin = session.data?.role === "ADMIN";
  const canWrite = isAdmin || session.data?.role === "RECEPTIONIST";
  // The form and the confirmation take the list's place and lead back to it.
  const [step, setStep] = useState<"create" | Sale>();
  const salesQuery = useQuery<
    Awaited<ReturnType<typeof getMonthSales>>,
    ServerError
  >({
    queryKey: ["sales", orgId, month],
    queryFn: () => getMonthSales(month),
    enabled: Boolean(orgId),
    retry: false,
  });
  if (step === "create")
    return <CreateSaleModal isOpen onClose={() => setStep(undefined)} />;
  if (step)
    return (
      <DeleteSaleModal isOpen sale={step} onClose={() => setStep(undefined)} />
    );
  const monthLabel = format(new Date(month + "-01T12:00:00"), "LLLL yyyy", {
    locale: es,
  });
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <DetailTitle Icon={ShoppingBagIcon}>Ventas de {monthLabel}</DetailTitle>
      }
      description={`Ventas del petshop de ${monthLabel}`}
      footer={
        canWrite ? (
          <div className="flex justify-end">
            <Button type="button" size="sm" onClick={() => setStep("create")}>
              <PlusIcon aria-hidden="true" className="size-4" />
              Registrar venta
            </Button>
          </div>
        ) : undefined
      }
    >
      {salesQuery.isPending ? (
        <ListSkeleton count={3} />
      ) : salesQuery.isError ? (
        <ErrorState
          error={salesQuery.error}
          retry={() => void salesQuery.refetch()}
          retrying={salesQuery.isFetching}
        />
      ) : salesQuery.data.length ? (
        <div className="flex flex-col gap-2">
          <p className="text-base-content/70 flex items-baseline justify-between gap-3 text-sm">
            <span>
              {salesQuery.data.length}{" "}
              {salesQuery.data.length === 1 ? "venta" : "ventas"}
            </span>
            <strong className="text-base-content text-lg tabular-nums">
              {money(
                salesQuery.data.reduce((sum, sale) => sum + sale.amount, 0),
              )}
            </strong>
          </p>
          <ul
            aria-label={`Ventas de ${monthLabel}`}
            className="divide-base-300 border-base-300 divide-y border-t"
          >
            {salesQuery.data.map((sale) => (
              <li key={sale.id} className="flex items-center gap-3 py-3">
                <CalendarLeaf date={new Date(sale.soldAt)} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold break-words">
                    {sale.description}
                  </p>
                  <p className="text-base-content/70 text-xs">
                    <time dateTime={sale.soldAt}>
                      <span className="sr-only">
                        {format(new Date(sale.soldAt), "d 'de' MMMM", {
                          locale: es,
                        })}{" "}
                      </span>
                      A las {format(new Date(sale.soldAt), "HH:mm")}
                    </time>
                    , registró{" "}
                    <strong className="text-base-content font-semibold">
                      {sale.createdBy}
                    </strong>
                  </p>
                  <p className="text-base-content/70 text-xs">
                    {sale.paymentMethod ? (
                      paymentLabels[sale.paymentMethod]
                    ) : (
                      <Unset>Pago sin registrar</Unset>
                    )}
                  </p>
                </div>
                <span className="shrink-0 text-sm font-bold tabular-nums">
                  {money(sale.amount)}
                </span>
                {isAdmin ? (
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    className="text-error"
                    aria-label={`Eliminar la venta de ${sale.description}`}
                    onClick={() => setStep(sale)}
                  >
                    <Trash2Icon aria-hidden="true" className="size-4" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <RestingState title="Sin ventas en este mes">
            {canWrite
              ? "Registrá lo que se vende en el mostrador para sumarlo a la ganancia."
              : null}
          </RestingState>
        </div>
      )}
    </Modal>
  );
}
