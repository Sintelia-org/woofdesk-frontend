"use client";

import { EyeIcon, EyeOffIcon } from "lucide-react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm, type SubmitHandler } from "react-hook-form";
import { useEffect, useState, useTransition } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ServerError } from "@/lib/types";
import { apiClient } from "@/lib/http/client";
import { RecoveryPasswordModal } from "@/components/modals/auth";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ErrorAlert, ErrorLabel } from "@/components/forms";
import { Button } from "@/components/shadcn/button";
import { LoadingScreen, RouteProgressBar } from "@/components/loading";
import { getErrorMessage } from "@/lib/query";
import { ConnectionNotice, isApiUnreachable } from "./connection-notice";
import Link from "next/link";
import { getSession, useSession } from "@/features/session/session.client";
import {
  homeHref,
  loginResponseSchema,
} from "@/features/session/session.common";
import { DitherSalon, type SalonMood } from "./dither-salon";

type Input = z.infer<typeof inputSchema>;
const inputSchema = z.object({
  email: z.string().email({ message: "Escribe un correo electrónico válido" }),
  password: z
    .string()
    .min(8, { message: "La contraseña debe tener al menos 8 carácteres" }),
});

export default function LoginPage() {
  const session = useSession();

  const router = useRouter();
  const queryClient = useQueryClient();
  // The transition stays pending until the dashboard route commits, which is
  // what keeps the progress bar visible for the whole redirect.
  const [isRedirecting, startRedirect] = useTransition();
  useEffect(() => {
    if (!session.data) return;
    const href = homeHref(session.data);
    startRedirect(() => router.replace(href));
  }, [session.data, router]);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isRecoveryPasswordModalOpen, setIsRecoveryPasswordModalOpen] =
    useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Input>({
    resolver: zodResolver(inputSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const mutation = useMutation<
    z.infer<typeof loginResponseSchema>,
    ServerError,
    Input
  >({
    mutationFn: async (data) => {
      const response = await apiClient.post("/api/auth/login", data);
      return loginResponseSchema.parse(response.data);
    },
    onSuccess: async () => {
      queryClient.clear();
      // A self-registered admin may still have to create the salon.
      const me = await queryClient.fetchQuery({
        queryKey: ["session"],
        queryFn: getSession,
      });
      startRedirect(() => router.replace(homeHref(me)));
    },
  });
  const isSubmitting = mutation.isPending || isRedirecting;

  const onSubmit: SubmitHandler<Input> = (data) => mutation.mutate(data);

  const submitError = mutation.isError
    ? mutation.error.response?.status === 401
      ? "El correo o la contraseña son incorrectos."
      : getErrorMessage(
          mutation.error,
          "No se pudo iniciar sesión. Intentá nuevamente.",
        )
    : undefined;

  // The dog mirrors the form: it closes its eyes while a hidden password is
  // typed, even right after an error.
  const dogMood: SalonMood =
    mutation.isSuccess || isRedirecting
      ? "happy"
      : isPasswordFocused && !isPasswordVisible
        ? "shy"
        : submitError
          ? "sad"
          : "idle";

  // The form only appears once /me confirms there is no session; an existing
  // session keeps the loading screen until the dashboard route commits.
  // Only the first check waits. A retry after an error starts "pending" again
  // (the query never had data), and must not hide the form behind it.
  if (session.isPending && session.errorUpdateCount === 0)
    return <LoadingScreen />;
  if (session.data) return <LoadingScreen />;

  return (
    <main className="bg-base-100 relative grid min-h-screen lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {isRedirecting ? (
        <RouteProgressBar label="Redirigiendo al panel" />
      ) : null}
      <DitherSalon
        mood={dogMood}
        className="h-[44vh] min-h-80 lg:sticky lg:top-0 lg:h-screen"
      />

      <div className="flex flex-col gap-10 px-6 py-8 sm:px-10 lg:justify-between lg:px-16 lg:py-12">
        <Image
          src="/brand/woofdesk-logo.webp"
          alt="WoofDesk"
          width={1820}
          height={356}
          priority
          className="h-8 w-auto self-start"
        />

        <div className="mx-auto w-full max-w-md">
          <h1 className="text-neutral text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Hola de nuevo.
          </h1>
          <p className="text-base-content/70 mt-3 leading-relaxed font-medium">
            Entrá para ver la agenda de hoy, tus clientes y sus perros.
          </p>
          <ConnectionNotice show={isApiUnreachable(session)} />
          <form
            onSubmit={handleSubmit(onSubmit)}
            aria-busy={isSubmitting}
            noValidate
            className="bg-base-200 mt-8 flex flex-col gap-5 rounded-[1.75rem] px-7 py-8 sm:px-9"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="email" className="text-sm font-semibold">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                aria-invalid={!!errors.email}
                placeholder="vos@tupeluqueria.com"
                className="input h-12 w-full bg-white"
                {...register("email")}
              />
              <ErrorLabel message={errors.email?.message} />
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <label htmlFor="password" className="text-sm font-semibold">
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={() => setIsRecoveryPasswordModalOpen(true)}
                  className="text-primary-ink cursor-pointer text-sm font-semibold hover:underline"
                >
                  ¿La olvidaste?
                </button>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  className="input h-12 w-full bg-white pr-12"
                  onFocus={() => setIsPasswordFocused(true)}
                  {...register("password", {
                    onBlur: () => setIsPasswordFocused(false),
                  })}
                />
                <button
                  type="button"
                  // Keeps focus in the field, so the dog's mood follows it.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => setIsPasswordVisible((visible) => !visible)}
                  className="text-base-content/70 hover:text-base-content absolute top-0.5 right-0.5 flex size-11 cursor-pointer items-center justify-center rounded-sm"
                  aria-label={
                    isPasswordVisible
                      ? "Ocultar contraseña"
                      : "Mostrar contraseña"
                  }
                >
                  {isPasswordVisible ? (
                    <EyeOffIcon aria-hidden="true" className="size-4.5" />
                  ) : (
                    <EyeIcon aria-hidden="true" className="size-4.5" />
                  )}
                </button>
              </div>
              <ErrorLabel message={errors.password?.message} />
            </div>

            <ErrorAlert
              message={submitError}
              onClick={mutation.reset}
              className="h-auto min-h-12 shadow-none"
            />

            <Button
              type="submit"
              loading={isSubmitting}
              className="text-neutral h-12 w-full font-bold"
            >
              {isRedirecting
                ? "Redirigiendo..."
                : mutation.isPending
                  ? "Ingresando..."
                  : "Ingresar"}
            </Button>
          </form>
          <p className="text-base-content/70 mt-6 text-center text-sm">
            ¿Todavía no usás WoofDesk?{" "}
            <Link
              href="/registro"
              className="text-primary-ink font-semibold hover:underline"
            >
              Creá tu cuenta
            </Link>
          </p>
        </div>
        <p className="text-base-content/60 text-center text-xs lg:text-left">
          © {new Date().getFullYear()} WoofDesk
        </p>
      </div>

      {isRecoveryPasswordModalOpen ? (
        <RecoveryPasswordModal
          isOpen
          onClose={() => setIsRecoveryPasswordModalOpen(false)}
        />
      ) : null}
    </main>
  );
}
