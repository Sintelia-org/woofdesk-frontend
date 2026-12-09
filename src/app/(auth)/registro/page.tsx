"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { EyeIcon, EyeOffIcon } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { ErrorAlert, ErrorLabel } from "@/components/forms";
import { LoadingScreen, RouteProgressBar } from "@/components/loading";
import { Button } from "@/components/shadcn/button";
import { register as registerAccount } from "@/features/onboarding/requests";
import {
  registerInputSchema,
  type RegisterInput,
} from "@/features/onboarding/schemas";
import { getSession, useSession } from "@/features/session/session.client";
import { homeHref } from "@/features/session/session.common";
import { getErrorMessage } from "@/lib/query";
import type { ServerError } from "@/lib/types";
import { ConnectionNotice, isApiUnreachable } from "../login/connection-notice";
import { DitherSalon, type SalonMood } from "../login/dither-salon";

function registerError(error: ServerError) {
  const body = error.response?.data;

  if (error.response?.status === 429) {
    const minutes = Math.max(
      1,
      Math.ceil((body?.retryAfterSeconds ?? 3600) / 60),
    );
    return `Hubo demasiados intentos desde esta conexión. Probá de nuevo en ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
  }
  return getErrorMessage(
    error,
    "No se pudo crear la cuenta. Intentá de nuevo.",
  );
}

export default function RegisterPage() {
  const session = useSession();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [isRedirecting, startRedirect] = useTransition();
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  // Someone already signed in goes where they belong.
  useEffect(() => {
    if (!session.data) return;
    const href = homeHref(session.data);
    startRedirect(() => router.replace(href));
  }, [session.data, router]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerInputSchema),
    defaultValues: { name: "", email: "", password: "" },
  });

  const mutation = useMutation<unknown, ServerError, RegisterInput>({
    mutationFn: registerAccount,
    onSuccess: async () => {
      // The response already signed the person in: next comes the onboarding.
      queryClient.clear();
      const me = await queryClient.fetchQuery({
        queryKey: ["session"],
        queryFn: getSession,
      });
      startRedirect(() => router.replace(homeHref(me)));
    },
  });
  const isSubmitting = mutation.isPending || isRedirecting;
  const submitError = mutation.error
    ? registerError(mutation.error)
    : undefined;

  const dogMood: SalonMood =
    mutation.isSuccess || isRedirecting
      ? "happy"
      : isPasswordFocused && !isPasswordVisible
        ? "shy"
        : submitError
          ? "sad"
          : "idle";

  // Only the first check waits; see the login page.
  if ((session.isPending && session.errorUpdateCount === 0) || session.data)
    return <LoadingScreen />;

  return (
    <main className="bg-base-100 relative grid min-h-screen lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
      {isRedirecting ? (
        <RouteProgressBar label="Preparando tu peluquería" />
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
            Abrí tu peluquería.
          </h1>
          <p className="text-base-content/70 mt-3 leading-relaxed font-medium">
            Creá tu cuenta y en unos minutos dejás lista la agenda, tus
            servicios y tu equipo.
          </p>
          <ConnectionNotice show={isApiUnreachable(session)} />
          <form
            onSubmit={handleSubmit((data) => mutation.mutate(data))}
            aria-busy={isSubmitting}
            noValidate
            className="bg-base-200 mt-8 flex flex-col gap-5 rounded-[1.75rem] px-7 py-8 sm:px-9"
          >
            <div className="flex flex-col gap-1.5">
              <label htmlFor="name" className="text-sm font-semibold">
                Tu nombre
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                aria-invalid={!!errors.name}
                placeholder="Nombre y apellido"
                className="input h-12 w-full bg-white"
                {...register("name")}
              />
              <ErrorLabel message={errors.name?.message} />
            </div>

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
              <label htmlFor="password" className="text-sm font-semibold">
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="password"
                  type={isPasswordVisible ? "text" : "password"}
                  autoComplete="new-password"
                  aria-invalid={!!errors.password}
                  aria-describedby="password-hint"
                  className="input h-12 w-full bg-white pr-12"
                  onFocus={() => setIsPasswordFocused(true)}
                  {...register("password", {
                    onBlur: () => setIsPasswordFocused(false),
                  })}
                />
                <button
                  type="button"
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
              <p id="password-hint" className="text-base-content/60 text-xs">
                Entre 8 y 72 caracteres.
              </p>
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
                ? "Preparando..."
                : mutation.isPending
                  ? "Creando la cuenta..."
                  : "Crear mi cuenta"}
            </Button>
          </form>
          <p className="text-base-content/70 mt-6 text-center text-sm">
            ¿Ya tenés cuenta?{" "}
            <Link
              href="/login"
              className="text-primary-ink font-semibold hover:underline"
            >
              Ingresá
            </Link>
          </p>
        </div>
        <p className="text-base-content/60 text-center text-xs lg:text-left">
          © {new Date().getFullYear()} WoofDesk
        </p>
      </div>
    </main>
  );
}
