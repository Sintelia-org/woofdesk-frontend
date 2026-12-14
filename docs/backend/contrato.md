---
fuentes:
  - src/lib/http/client.ts
  - src/lib/query.ts
  - src/lib/types.ts
  - src/features/session/session.common.ts
  - src/features/onboarding/requests.ts
  - backend:src/main/java/com/peluqueria/turnos/security/SecurityConfig.java
  - backend:src/main/java/com/peluqueria/turnos/security/AuthCookieService.java
  - backend:src/main/java/com/peluqueria/turnos/security/SessionValidator.java
  - backend:src/main/java/com/peluqueria/turnos/security/OrganizationRequiredInterceptor.java
  - backend:src/main/java/com/peluqueria/turnos/auth/RegistrationController.java
  - backend:src/main/java/com/peluqueria/turnos/auth/AuthController.java
  - backend:src/main/java/com/peluqueria/turnos/auth/MeResponse.java
  - backend:src/main/java/com/peluqueria/turnos/auth/LoginResponse.java
  - backend:src/main/java/com/peluqueria/turnos/common/exception/GlobalExceptionHandler.java
  - backend:src/main/java/com/peluqueria/turnos/common/web/PageResponse.java
  - backend:src/main/java/com/peluqueria/turnos/organization/OrganizationController.java
  - backend:src/main/java/com/peluqueria/turnos/onboarding/OnboardingController.java
backend_ref: c434710
verificado: 2026-12-11
---

# Contrato con `woofdesk-backend`

Backend Spring Boot en `../woofdesk-backend`, branch de referencia `origin/main`. Se lee solo con `git -C ../woofdesk-backend show origin/main:<ruta>` o `git grep`, sin checkout. Las reglas de cada entidad están en los docs de `docs/dominios/`.

## Sesión, cookies y CSRF

- El JWT viaja solo en la cookie `access_token` (HttpOnly, 24 h). El backend **no acepta** el header `Authorization`.
- `XSRF-TOKEN` es una cookie legible. El cliente Axios la copia al header `X-XSRF-TOKEN` (`withXSRFToken`).
- El CSRF se exige solo en escrituras (no GET/HEAD/OPTIONS) **que llevan cookie de sesión**. Sin sesión, una escritura da 401, no 403.
- Exentos de CSRF: login, registro (`/api/auth/register`), forgot-password, reset-password y `/api/platform/**`. **Logout no está exento**: necesita el header.
- Si falta la cookie `XSRF-TOKEN`, `GET /api/auth/me` la vuelve a emitir.
- El frontend tiene que poder leer `XSRF-TOKEN`: mismo host, proxy o dominio de cookie compartido. Un despliegue cross-site necesita cambios en el backend.
- Las cookies salen con `Secure` por defecto. En http local hay que desactivarlo por configuración del backend **(sin confirmar qué variable)**.
- CORS solo deja pasar los headers `Content-Type` y `X-XSRF-TOKEN`. No agregues headers propios.

## `/me` y login

- `GET /api/auth/me` → `{ user: {id, name, email}, organization: {id, name}, role: {id, name}, onboarding }`. `whoamiSchema` lo valida y lo aplana a `userId`, `userName`, `email`, `orgId`, `orgName`, `role` y `onboarding`.
- `onboarding` solo viene para ADMIN (`null` para el resto): `{ organizationCreated, steps: [{key, name, done}] }`. Ver `docs/dominios/onboarding.md`.
- `/me` no trae vencimiento de sesión ni zona horaria (la zona sale de `GET /api/organization`).
- `POST /api/auth/register` → 201 con el mismo body que el login, y deja las cookies de sesión: la persona queda logueada.
- `POST /api/auth/login` → `{ expiresAt, user: {id, name, email, role, orgId, orgName} }`. Acá `role` es un string libre.
- Todo fallo de login da 401 con el mismo mensaje (mail inexistente, contraseña mala, usuario u organización inactivos).
- Bloqueo por intentos: 5 fallos por mail o 30 por IP en 15 minutos → 429 `TOO_MANY_ATTEMPTS` con `retryAfterSeconds`. Leelo del body: el header `Retry-After` no pasa CORS.

## Organización (multi-tenant)

- La organización sale del token. **Ningún endpoint recibe un id de organización.** El `[org]` de la URL es solo para mostrar.
- Un id de otra organización responde 404, igual que uno inexistente.

## Sesiones revocadas

- Una sesión inválida o revocada responde **401 sin body**.
- El backend revoca todas las sesiones de un usuario cuando: cambia su rol, se lo desactiva, un admin le asigna contraseña, cambia su propia contraseña, usa "cerrar todas las sesiones" o usa un enlace de recuperación.
- Cambiar la propia contraseña devuelve una cookie nueva en esa respuesta. Los demás dispositivos quedan afuera.

## Errores

Formato `ProblemDetail` (`type`, `title`, `status`, `detail`) con propiedades extra.

| Status | Cuándo                                     | Extra                                              |
| ------ | ------------------------------------------ | -------------------------------------------------- |
| 400    | Validación de campos                       | `errors: { campo: mensaje }`, un mensaje por campo |
| 400    | JSON o enum ilegible                       | —                                                  |
| 401    | Credenciales o sesión                      | Sin body si es la sesión                           |
| 404    | No existe o es de otra organización        | —                                                  |
| 409    | Conflicto                                  | `code` y datos extra                               |
| 422    | Regla de negocio                           | Solo `detail`                                      |
| 403    | Organización sin crear                     | `code: ORGANIZATION_REQUIRED`                      |
| 429    | Demasiados intentos de login o de registro | `code`, `retryAfterSeconds`                        |

- Los 403 por rol o CSRF, y los 400 por parámetros faltantes, probablemente no son `ProblemDetail` sino el JSON por defecto de Spring **(sin confirmar)**. Leé `code` de forma defensiva.
- `getErrorMessage` (`src/lib/query.ts`) muestra `errors` de campos, luego `detail`, y oculta los 5xx.

Valores de `code`:

| Code                           | Status | Extra               | Dónde                                                                                                            |
| ------------------------------ | ------ | ------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `DUPLICATE_PHONE`              | 409    | `existingClients`   | Clientes; se saltea con `?confirmDuplicate=true`                                                                 |
| `DUPLICATE_SERVICE_NAME`       | 409    | `existingServiceId` | Servicios                                                                                                        |
| `DUPLICATE_EMAIL`              | 409    | —                   | Usuarios y registro; el mail es único entre **todas** las organizaciones                                         |
| `LAST_ADMIN`                   | 409    | —                   | Usuarios                                                                                                         |
| `USER_ALREADY_LINKED`          | 409    | `employeeId`        | Personal                                                                                                         |
| `APPOINTMENT_MODIFIED`         | 409    | `currentVersion`    | Turnos, `version` desactualizada                                                                                 |
| `APPOINTMENT_COMPLETED`        | 409    | `state`             | Turnos                                                                                                           |
| `APPOINTMENT_NOT_COMPLETED`    | 409    | `state`             | Turnos, al reabrir                                                                                               |
| `CONCURRENT_MODIFICATION`      | 409    | —                   | Escritura simultánea                                                                                             |
| `TOO_MANY_ATTEMPTS`            | 429    | `retryAfterSeconds` | Login (5 por mail o 30 por IP en 15 min) y registro (5 por IP por hora)                                          |
| `ORGANIZATION_REQUIRED`        | 403    | —                   | Todo, salvo `/me`, crear la organización, cambio de contraseña y logout, mientras la organización no está creada |
| `ORGANIZATION_ALREADY_CREATED` | 409    | —                   | `POST /api/organization` repetido; los cambios van por PUT                                                       |

## Paginación

- Paginados (`PageResponse {content, page, size, totalElements, totalPages}`): clientes, mascotas, personal, usuarios y el historial de turnos.
- `page` empieza en **0**; la UI muestra desde 1. `size` va de 1 a 100; el backend lo recorta.
- Devuelven un array sin paginar: turnos, servicios, razas y roles. Esas pantallas paginan del lado del cliente.
- El orden lo fija el backend. Las tablas solo reordenan la página cargada.

## PUT reemplaza, pero no siempre igual

Mandá siempre el objeto completo. Lo que se omite se trata distinto según la entidad:

- Turno: omitir `paymentMethod` o `info` los **borra**; omitir `maintenance`, `discounts` o `surcharges` conserva lo anterior.
- Mascota: lo omitido se borra, salvo `allergy`, que conserva su valor.
- Personal: omitir `userId` **desvincula** el usuario.
- Usuario: omitir `phone` lo borra. La contraseña no va en el PUT.

## Lo que la UI simula sin backend

Horarios de atención, días sin atención, capacidad, duración y fin del turno, personal asignado y el estado cancelado viven en `localStorage` hasta que el backend los implemente (modelo en `propuesta-modelo-agenda.md`; detalle en `docs/dominios/turnos/horarios-y-capacidad.md`). Los payloads a `/api/appointments` no llevan `durationMinutes` ni `employeeIds`: `toApiPayload` los saca.

## Endpoints que la UI todavía no usa

- `GET /api/clients/{id}/appointments` y `GET /api/pets/{id}/appointments`: historial paginado, cualquier rol.
- `/api/platform/**`: alta de organizaciones con clave propia. No es para el navegador; no lo consumas.

## Problemas conocidos

- El logout del backend no borra la cookie `XSRF-TOKEN`.
- En el backend, la documentación de reset-password dice que las sesiones abiertas siguen válidas, y la de desactivar usuario dice que duran hasta 24 h. El código revoca las sesiones en el momento.
- Las contraseñas que asigna un admin (al crear o resetear) no obligan a cambiarlas.
