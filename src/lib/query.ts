import axios from "axios";
import { ZodError } from "zod";
import type { ApiErrorBody } from "./types";
/**
 * The request never got an answer: the API is down or still starting, the
 * network dropped, it timed out, or CORS blocked the response (the browser
 * hides the status in that case).
 */
export function isNetworkError(error: unknown) {
  return (
    axios.isAxiosError(error) &&
    (!error.response ||
      error.code === "ERR_NETWORK" ||
      error.code === "ECONNABORTED")
  );
}
/** A rule the client checks itself; its message is already written for the person. */
export class UserFacingError extends Error {}

export function getErrorMessage(error: unknown, fallback = "Ocurrió un error") {
  if (!error) return fallback;
  if (error instanceof UserFacingError) return error.message;
  if (error instanceof ZodError)
    return "La respuesta del servidor no tiene el formato esperado.";
  if (axios.isAxiosError<ApiErrorBody>(error)) {
    if (error.code === "ERR_NETWORK")
      return "No se pudo conectar con el servidor.";
    if (error.response?.status === 401)
      return "Tu sesión venció. Volvé a iniciar sesión.";
    if (error.response?.status === 403)
      return "No tenés permiso para esta acción o la sesión necesita actualizarse.";
    if (error.response && error.response.status >= 500)
      return "El servidor no pudo completar la solicitud.";
    const body = error.response?.data;
    const fields = body?.errors
      ? Object.values(body.errors).flat().join(" · ")
      : "";
    return fields || body?.detail || body?.message || fallback;
  }
  return fallback;
}
