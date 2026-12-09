import { WifiOffIcon } from "lucide-react";
import { isNetworkError } from "@/lib/query";

/**
 * /me got no answer and is not loaded. While it re-checks, the query is
 * "pending" with no error, so a past failure (`errorUpdateCount`) keeps the
 * notice up until a real answer (session or 401) arrives.
 */
export function isApiUnreachable(session: {
  data?: unknown;
  error: unknown;
  isPending: boolean;
  errorUpdateCount: number;
}) {
  if (session.data) return false;
  if (session.error) return isNetworkError(session.error);
  return session.isPending && session.errorUpdateCount > 0;
}

/**
 * Shown on the login and registration pages while /me gets no answer. The
 * session query keeps checking, so the page moves on by itself once the API
 * is back: home if there is a session, or the form if there is none.
 */
export function ConnectionNotice({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <p
      role="status"
      className="bg-warning/15 mt-6 flex items-start gap-3 rounded-xl p-4 text-sm leading-relaxed"
    >
      <WifiOffIcon
        aria-hidden="true"
        className="text-warning mt-0.5 size-4.5 shrink-0"
      />
      <span>
        <strong className="font-semibold">
          No pudimos conectar con el servidor.
        </strong>{" "}
        Seguimos intentando cada unos segundos; si tenés sesión abierta, te
        llevamos a tu peluquería apenas responda.
      </span>
    </p>
  );
}
