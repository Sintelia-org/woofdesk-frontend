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
verificado: 2026-12-28
---

# Contrato con `woofdesk-backend`

Backend Spring Boot en `../woofdesk-backend`, branch de referencia `origin/main`. Se lee solo con `git -C ../woofdesk-backend show origin/main:<ruta>` o `git grep`, sin checkout. Las reglas de cada entidad están en los docs de `docs/dominios/`.

## Sesión, cookies y CSRF

- El JWT viaja solo en la cookie `access_token` (HttpOnly, 24 h). El backend **no acepta** el header `Authorization`.
- `XSRF-TOKEN` es una cookie legible. El cliente Axios la copia al header `X-XSRF-TOKEN` (`withXSRFToken`).
- El CSRF se exige solo en escrituras (no GET/HEAD/OPTIONS) **que llevan cookie de sesión**. Sin sesión, una escritura da 401, no 403.
- Exentos de CSRF: login, registro (`/api/auth/register`), forgot-password, reset-password y `/api/platform/**`. **Logout no está exento**: necesita el header.
- Si falta la cookie `XSRF-TOKEN`, `GET /api/auth/me` la vuelve a emitir.
- En `origin/main`, cada pedido con sesión borra `XSRF-TOKEN` y la escritura siguiente puede dar 403. Corregido en la rama `feature/agenda-y-ventas` del backend.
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

| Code                           | Status | Extra                     | Dónde                                                                                                            |
| ------------------------------ | ------ | ------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `DUPLICATE_PHONE`              | 409    | `existingClients`         | Clientes; se saltea con `?confirmDuplicate=true`                                                                 |
| `DUPLICATE_SERVICE_NAME`       | 409    | `existingServiceId`       | Servicios                                                                                                        |
| `DUPLICATE_EMAIL`              | 409    | —                         | Usuarios y registro; el mail es único entre **todas** las organizaciones                                         |
| `LAST_ADMIN`                   | 409    | —                         | Usuarios                                                                                                         |
| `USER_ALREADY_LINKED`          | 409    | `employeeId`              | Personal                                                                                                         |
| `APPOINTMENT_MODIFIED`         | 409    | `currentVersion`          | Turnos, `version` desactualizada                                                                                 |
| `APPOINTMENT_COMPLETED`        | 409    | `state`                   | Turnos                                                                                                           |
| `APPOINTMENT_CANCELLED`        | 409    | `state`                   | Turnos: editar, completar, cancelar, asignar o eliminar uno cancelado                                            |
| `APPOINTMENT_NOT_CANCELLED`    | 409    | `state`                   | Turnos, `restore`                                                                                                |
| `OUTSIDE_BUSINESS_HOURS`       | 409    | según la regla            | Turnos, fuera del horario o en un día u horario sin atención                                                     |
| `SCHEDULE_FULL`                | 409    | `overlapping`, `capacity` | Turnos, por encima de la capacidad                                                                               |
| `APPOINTMENT_NOT_COMPLETED`    | 409    | `state`                   | Turnos, al reabrir                                                                                               |
| `CONCURRENT_MODIFICATION`      | 409    | —                         | Escritura simultánea                                                                                             |
| `TOO_MANY_ATTEMPTS`            | 429    | `retryAfterSeconds`       | Login (5 por mail o 30 por IP en 15 min) y registro (5 por IP por hora)                                          |
| `ORGANIZATION_REQUIRED`        | 403    | —                         | Todo, salvo `/me`, crear la organización, cambio de contraseña y logout, mientras la organización no está creada |
| `ORGANIZATION_ALREADY_CREATED` | 409    | —                         | `POST /api/organization` repetido; los cambios van por PUT                                                       |

## Paginación

- Paginados (`PageResponse {content, page, size, totalElements, totalPages}`): clientes, mascotas, personal, usuarios y el historial de turnos (cliente y mascota).
- `page` empieza en **0**; la UI muestra desde 1. `size` va de 1 a 100; el backend lo recorta.
- Devuelven un array sin paginar: turnos, servicios, razas, roles, ventas, excepciones de horario y `/api/employees/options`. Esas pantallas paginan del lado del cliente.
- El orden lo fija el backend. Las tablas solo reordenan la página cargada.

## PUT reemplaza, pero no siempre igual

Mandá siempre el objeto completo. Lo que se omite se trata distinto según la entidad:

- Turno: omitir `paymentMethod` o `info` los **borra**; omitir `maintenance`, `discounts`, `surcharges`, `durationMinutes` o `employeeIds` conserva lo anterior.
- Mascota: lo omitido se borra, salvo `allergy`, que conserva su valor.
- Personal: omitir `userId` **desvincula** el usuario.
- Usuario: omitir `phone` lo borra. La contraseña no va en el PUT.

## Horarios, personal, cancelación, totales y ventas

Acordado en el issue 1 de `woofdesk-backend` y su contrato ampliado. Probado contra el backend de la rama `feature/agenda-y-ventas` (2026-12-28). Hasta que se una, `origin/main` no tiene estos endpoints.

| Endpoint                                              | Roles               | Notas                                                                                                                              |
| ----------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/schedule`                                   | Todos               | `configured`, siempre 7 días (1 = lunes), `capacity`, `defaultDurationMinutes`. Con `configured: false` es una sugerencia          |
| `PUT /api/schedule`                                   | ADMIN               | El mismo objeto sin `configured`; reemplaza todo                                                                                   |
| `GET /api/schedule/exceptions?from&to`                | Todos               | Los dos opcionales. **Sin `from`, desde hoy.** `kind` distingue `CLOSURE` (`startsOn`, `endsOn`) de `BLOCK` (`date`, `from`, `to`) |
| `POST` / `DELETE /{id}` de `/api/schedule/exceptions` | ADMIN               | El POST manda `allDay`, `startsOn`, `endsOn`, `from`, `to`, `reason`                                                               |
| `POST` / `PUT /api/appointments`                      | ADMIN, RECEPTIONIST | Suman `durationMinutes` (15 a 720) y `employeeIds` (reemplaza; `[]` = nadie)                                                       |
| `PUT /api/appointments/{id}/employees`                | ADMIN, RECEPTIONIST | `{ employeeIds }`                                                                                                                  |
| `POST /api/appointments/{id}/cancel`                  | ADMIN, RECEPTIONIST | `{ reason }`, opcional, hasta 250                                                                                                  |
| `POST /api/appointments/{id}/restore`                 | ADMIN               | Solo cancelados; vuelve a controlar la disponibilidad                                                                              |
| `GET /api/employees/options`                          | Todos               | Activos: `id`, `name`, `role`. Sin paginar                                                                                         |
| `GET /api/clients/summary`                            | Todos               | `{ active, inactive }`                                                                                                             |
| `GET /api/pets/summary`                               | Todos               | Suma `activeBySize`, siempre con las cinco claves (`UNKNOWN` = sin tamaño)                                                         |
| `GET /api/sales?from&to`                              | Todos               | Obligatorios, hasta 62 días, la más reciente primero                                                                               |
| `POST /api/sales`                                     | ADMIN, RECEPTIONIST | `soldAt` omitido = ahora                                                                                                           |
| `DELETE /api/sales/{id}`                              | ADMIN               | 204                                                                                                                                |

- Los turnos (lista, historiales y detalle) traen `durationMinutes`, `endsAt`, `employees` y `cancelReason`. El frontend los valida como obligatorios: si falta uno, la pantalla muestra el error de formato.
- No hay parámetro para forzar un turno fuera de horario o sin lugar.

## Endpoints que la UI todavía no usa

- `GET /api/clients/{id}/appointments`: historial paginado, cualquier rol.
- `/api/platform/**`: alta de organizaciones con clave propia. No es para el navegador; no lo consumas.

## Problemas conocidos

- El logout del backend no borra la cookie `XSRF-TOKEN`.
- En el backend, la documentación de reset-password dice que las sesiones abiertas siguen válidas, y la de desactivar usuario dice que duran hasta 24 h. El código revoca las sesiones en el momento.
- Las contraseñas que asigna un admin (al crear o resetear) no obligan a cambiarlas.
