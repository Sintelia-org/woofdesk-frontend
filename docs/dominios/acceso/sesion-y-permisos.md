---
fuentes:
  - src/app/page.tsx
  - src/app/(auth)/login/page.tsx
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
backend_ref: 0f52ed1
verificado: 2026-11-25
---

# Sesión y permisos

## Entrada y login

- `/` espera a `/me`:
  - con sesión, va a `/{orgId}/dashboard`;
  - con 401, va a `/login`;
  - con otro error, muestra `ErrorState` con "Reintentar". No manda al login, porque no se sabe si la sesión es válida.
- `/login` muestra la pantalla de carga mientras `/me` responde. El formulario aparece solo si no hay sesión. Con sesión, queda en carga hasta abrir el dashboard.
- Al loguear: `queryClient.clear()`, se invalida `["session"]` y se redirige con el `orgId` de la respuesta del login.
- Logout y "cerrar todas las sesiones" limpian la cache y van a `/login`. Así no se cruzan datos entre organizaciones.

## Dentro de la app

- `SessionGuard` protege **solo el área de contenido**. El menú lateral se dibuja afuera, así un error de `/me` no lo saca. El menú arma los links con el `[org]` de la URL mientras la sesión no cargó.
- Si el `[org]` de la URL no coincide con el de la sesión, redirige a `/{orgId}/dashboard`, no a la misma pantalla.
- `[org]/(general)/error.tsx` se dibuja dentro del layout: un error de render también deja el menú.
- `/me` se considera vigente 30 s y no se refresca al volver a la ventana. Otras consultas con 401 solo muestran "Tu sesión venció" hasta el próximo refetch de `/me`.
- Las claves de React Query incluyen `orgId`.
- `session.server.ts` (`withAuth`, `redirectIfLoggedIn`) no se usa: toda la autenticación corre en el cliente.

## Roles

Son tres, fijos y globales: `ADMIN` (Administrador), `RECEPTIONIST` (Recepcionista) y `GROOMER` (Peluquero). El backend es la autoridad; la UI solo oculta controles.

| Área | Leer | Escribir |
| --- | --- | --- |
| Clientes, mascotas, turnos (crear/editar) | Todos | ADMIN, RECEPTIONIST |
| Activar/desactivar clientes y mascotas | Todos | ADMIN, RECEPTIONIST |
| Completar, reabrir y eliminar turnos | Todos | ADMIN |
| Servicios | Todos | ADMIN |
| Razas y roles | Todos | Nadie (catálogos de solo lectura) |
| Personal y usuarios | Solo ADMIN | Solo ADMIN |

- En Configuración, las pestañas Personal y Usuarios se ocultan a quien no es ADMIN. `/configuracion` lleva al ADMIN a Personal y al resto a Mi cuenta.
- La pestaña Roles muestra esta matriz en modo lectura. Si cambian los permisos del backend, actualizá `permissionGroups` en esa página.

## Errores de sesión

- `whoamiSchema` exige un rol `ADMIN`, `RECEPTIONIST` o `GROOMER`. Un rol nuevo en el backend rompe el parseo, y el guard muestra el detalle de Zod en lugar de la app.

## Problemas conocidos

- El schema del login acepta cualquier string como rol; el de `/me`, solo los tres conocidos.
- Si el logout falla, no se limpia la cache ni se sale de la pantalla.
- No se maneja el 403 `PASSWORD_CHANGE_REQUIRED` (ver `docs/backend/contrato.md`).
