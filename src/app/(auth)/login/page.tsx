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
import { useSession } from "@/features/session/session.client";
import { loginResponseSchema } from "@/features/session/session.common";
import { LoginBackdrop } from "./login-backdrop";
import { LoginDog, type DogMood } from "./login-dog";

// Email length at which the dog's eyes reach the end of the field.
const READ_FULL_LENGTH = 28;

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
    const dashboardHref = `/${session.data.orgId}/dashboard`;
    startRedirect(() => router.replace(dashboardHref));
  }, [session.data, router]);
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [isRecoveryPasswordModalOpen, setIsRecoveryPasswordModalOpen] =
    useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password">();

  const {
    register,
    handleSubmit,
    watch,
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
    onSuccess: async (result) => {
      queryClient.clear();
      await queryClient.invalidateQueries({ queryKey: ["session"] });
      startRedirect(() => router.replace(`/${result.user.orgId}/dashboard`));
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

  // The dog mirrors the form: typing the password always wins, so it hides
  // its eyes even right after an error.
  const dogMood: DogMood =
    mutation.isSuccess || isRedirecting
      ? "happy"
      : focusedField === "password"
        ? isPasswordVisible
          ? "peek"
          : "hide"
        : focusedField === "email"
          ? "read"
          : submitError
            ? "sad"
            : "idle";
  const readProgress = Math.min(watch("email").length / READ_FULL_LENGTH, 1);

  // The form only appears once /me confirms there is no session; an existing
  // session keeps the loading screen until the dashboard route commits.
  if (session.isPending) return <LoadingScreen />;
  if (session.data) return <LoadingScreen />;

  return (
    <main className="relative min-h-screen overflow-hidden bg-white">
      <LoginBackdrop />
      {isRedirecting ? (
        <RouteProgressBar label="Redirigiendo al panel" />
      ) : null}
      <div className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-12 px-6 py-10 sm:px-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-20 lg:py-14">
        <div className="flex flex-col gap-10 lg:h-full lg:justify-between">
          <Image
            src="/brand/woofdesk-logo.webp"
            alt="WoofDesk"
            width={1820}
            height={356}
            priority
            className="h-8 w-auto self-start"
          />
          <div>
            <h1 className="text-neutral text-5xl font-semibold tracking-tight text-balance sm:text-6xl lg:text-[5.5rem] lg:leading-[0.95]">
              Hola de nuevo.
            </h1>
            <p className="text-base-content/70 mt-6 max-w-md text-lg leading-relaxed">
              Entrá para ver la agenda de hoy, tus clientes y sus perros.
            </p>
          </div>
          <p className="text-base-content/60 hidden text-xs lg:block">
            © {new Date().getFullYear()} WoofDesk
          </p>
        </div>

        <div className="mx-auto w-full max-w-md">
          {/* The dog's paws rest on the top edge of the form. */}
          <LoginDog
            mood={dogMood}
            readProgress={readProgress}
            className="relative z-10 mx-auto -mb-8 block w-72"
          />
          <form
            onSubmit={handleSubmit(onSubmit)}
            aria-busy={isSubmitting}
            noValidate
            className="bg-base-200 flex flex-col gap-5 rounded-[1.75rem] px-7 pt-10 pb-8 sm:px-9"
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
                onFocus={() => setFocusedField("email")}
                {...register("email", {
                  onBlur: () => setFocusedField(undefined),
                })}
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
                  onFocus={() => setFocusedField("password")}
                  {...register("password", {
                    onBlur: () => setFocusedField(undefined),
                  })}
                />
                <button
                  type="button"
                  // Keeps focus in the field, so the dog keeps its paws up.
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
          <p className="text-base-content/60 mt-6 text-center text-xs lg:hidden">
            © {new Date().getFullYear()} WoofDesk
          </p>
        </div>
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
