---
fuentes:
  - src/app/page.tsx
  - src/app/(auth)/login/page.tsx
  - src/app/(auth)/registro/page.tsx
  - src/app/(auth)/login/connection-notice.tsx
  - src/app/[org]/onboarding/page.tsx
  - src/components/session-guard.tsx
  - src/app/[org]/(general)/layout.tsx
  - src/app/[org]/(general)/error.tsx
  - src/features/session/session.client.ts
  - src/features/session/session.common.ts
  - src/features/session/session.server.ts
  - src/app/[org]/(general)/configuracion/roles/page.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentController.java
  - backend:src/main/java/com/peluqueria/turnos/client/ClientController.java
  - backend:src/main/java/com/peluqueria/turnos/grooming/ServiceController.java
  - backend:src/main/java/com/peluqueria/turnos/employee/EmployeeController.java
  - backend:src/main/java/com/peluqueria/turnos/user/UserController.java
  - backend:src/main/java/com/peluqueria/turnos/auth/RegistrationController.java
  - backend:src/main/java/com/peluqueria/turnos/security/OrganizationRequiredInterceptor.java
backend_ref: c434710
verificado: 2026-12-28
---

# Sesión y permisos

## Entrada y login

- `/` espera a `/me`:
  - con sesión, va a `/{orgId}/dashboard`, o a `/{orgId}/onboarding` si es un ADMIN que todavía no creó su peluquería (`homeHref`);
  - con 401, va a `/login`;
  - sin respuesta del servidor (caído, arrancando, CORS o timeout), `/me` reintenta solo unos 15 s con la pantalla de carga y después va a `/login` (`goesToLogin`);
  - con otro error (5xx o datos inválidos), muestra `ErrorState` con "Reintentar", que indica cuándo está reintentando.
- `/login` muestra la pantalla de carga solo en la primera verificación de `/me`. El formulario aparece si no hay sesión. Con sesión, queda en carga hasta abrir el dashboard.
- Si el servidor no responde, `/login` y `/registro` muestran el formulario con un aviso, y `/me` vuelve a probar cada 5 s: cuando responde con sesión, la página redirige sola. Un reintento de una consulta sin datos vuelve a quedar "pending"; por eso esas páginas miran `errorUpdateCount` y no solo `isPending`.
- Ojo: el backend solo acepta el origen de `APP_CORS_ALLOWED_ORIGINS` (por defecto `http://localhost:3000`). Abrir el front en otro puerto o en `127.0.0.1` se ve como "sin conexión".
- Al loguear: `queryClient.clear()`, se vuelve a pedir `/me` y se redirige con `homeHref`.
- `/registro` crea la cuenta con `POST /api/auth/register`. La respuesta ya deja la sesión abierta, así que va directo al onboarding. Maneja `DUPLICATE_EMAIL` (409) y `TOO_MANY_ATTEMPTS` (429, 5 registros por IP por hora).
- Logout y "cerrar todas las sesiones" limpian la cache y van a `/login`. Así no se cruzan datos entre organizaciones.

## Dentro de la app

- `SessionGuard` protege **solo el área de contenido**. El menú lateral se dibuja afuera, así un error de `/me` no lo saca. El menú arma los links con el `[org]` de la URL mientras la sesión no cargó.
- Si el `[org]` de la URL no coincide con el de la sesión, redirige a `/{orgId}/dashboard`, no a la misma pantalla.
- Si `needsOrganization` (`onboarding.organizationCreated === false`), redirige a `/{orgId}/onboarding`: hasta crear la peluquería, el backend responde 403 `ORGANIZATION_REQUIRED` a casi todo. Detalle en `docs/dominios/onboarding.md`.
- `[org]/(general)/error.tsx` se dibuja dentro del layout: un error de render también deja el menú.
- `/me` se considera vigente 30 s y no se refresca al volver a la ventana. Otras consultas con 401 solo muestran "Tu sesión venció" hasta el próximo refetch de `/me`.
- Las claves de React Query incluyen `orgId`.
- `session.server.ts` (`withAuth`, `redirectIfLoggedIn`) no se usa: toda la autenticación corre en el cliente.

## Roles

Son tres, fijos y globales: `ADMIN` (Administrador), `RECEPTIONIST` (Recepcionista) y `GROOMER` (Peluquero). El backend es la autoridad; la UI solo oculta controles.

| Área                                                                     | Leer                                                                          | Escribir                          |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | --------------------------------- |
| Clientes, mascotas, turnos (crear/editar)                                | Todos                                                                         | ADMIN, RECEPTIONIST               |
| Activar/desactivar clientes y mascotas                                   | Todos                                                                         | ADMIN, RECEPTIONIST               |
| Asignar personal y cancelar turnos                                       | Todos                                                                         | ADMIN, RECEPTIONIST               |
| Completar, volver a agendar (completados y cancelados) y eliminar turnos | Todos                                                                         | ADMIN                             |
| Ventas: registrar                                                        | Todos                                                                         | ADMIN, RECEPTIONIST               |
| Ventas: eliminar                                                         | Todos                                                                         | ADMIN                             |
| Horarios, capacidad y días sin atención                                  | Todos                                                                         | ADMIN                             |
| Servicios                                                                | Todos                                                                         | ADMIN                             |
| Razas y roles                                                            | Todos                                                                         | Nadie (catálogos de solo lectura) |
| Personal y usuarios                                                      | Solo ADMIN (los nombres del personal activo, todos: `/api/employees/options`) | Solo ADMIN                        |

- En Configuración, las pestañas Personal, Usuarios y Horarios se ocultan a quien no es ADMIN. `/configuracion` lleva al ADMIN a Personal y al resto a Mi cuenta.
- La pestaña Roles muestra esta matriz en modo lectura. Si cambian los permisos del backend, actualizá `permissionGroups` en esa página.

## Errores de sesión

- `whoamiSchema` exige un rol `ADMIN`, `RECEPTIONIST` o `GROOMER`. Un rol nuevo en el backend rompe el parseo, y el guard muestra el detalle de Zod en lugar de la app.

## Problemas conocidos

- El schema del login acepta cualquier string como rol; el de `/me`, solo los tres conocidos.
- Si el logout falla, no se limpia la cache ni se sale de la pantalla.
