---
fuentes:
  - src/utils/sections.ts
  - src/app/[org]/(general)/configuracion/settings-tabs.tsx
  - src/components/layout/system-navigation.tsx
  - src/features/appointments/requests.ts
  - src/features/clients/requests.ts
  - src/features/pets/requests.ts
  - src/features/services/requests.ts
  - src/features/breeds/requests.ts
  - src/features/employees/requests.ts
  - src/features/users/requests.ts
  - src/features/roles/requests.ts
  - src/features/onboarding/requests.ts
verificado: 2026-12-01
---

# Mapa de vistas

Del nombre que usa la gente (o un ticket) a la ruta, los archivos y los endpoints. `[org]` es el id numérico de la organización y solo se usa para mostrar (ver `docs/backend/contrato.md`).

## Menú lateral

- **Gestión:** Resumen, Agenda, Turnos, Mascotas, Clientes.
- **Negocio:** Servicios, Razas.
- **Ajustes:** Configuración.
- **Pie:** "Centro de ayuda", el nombre del usuario (lleva a Mi cuenta) y "Cerrar sesión".
- El menú sale de `src/utils/sections.ts`; escritorio y celular usan la misma lista.

## Vistas

| Nombre en la UI | Ruta | Archivos clave | Endpoints |
| --- | --- | --- | --- |
| (entrada) | `/` | `src/app/page.tsx` | `GET /api/auth/me`; decide entre login, onboarding (`homeHref`) y dashboard |
| Login / "Hola de nuevo." | `/login` | `src/app/(auth)/login/page.tsx`, escena 3D interactiva con tramado (juego, baño, secado y espejo): línea de tiempo en `dither-salon.tsx` y motor three.js, cargado aparte, en `salon-3d.ts`, `RecoveryPasswordModal` en `src/components/modals/auth.tsx` | `POST /api/auth/login`, `POST /api/auth/forgot-password` |
| Crear cuenta / "Abrí tu peluquería." | `/registro` | `src/app/(auth)/registro/page.tsx` (misma escena 3D que el login) | `POST /api/auth/register` |
| Configuración inicial (onboarding) | `/[org]/onboarding` | `src/features/onboarding/onboarding-page.tsx`, `onboarding-steps.tsx`; fuera de `(general)`, sin menú | `POST`/`GET`/`PUT /api/organization`, `POST /api/onboarding/steps/{key}`, `POST /api/onboarding/skip-all`, y los de servicios, usuarios, personal, clientes, mascotas y turnos |
| Elegí una contraseña nueva | `/reset-password` | `src/app/(auth)/reset-password/page.tsx` | `POST /api/auth/reset-password` con `?token` del mail |
| Resumen | `/[org]/dashboard` | `src/features/dashboard/dashboard-page.tsx` (con el aviso de pasos pendientes del onboarding), `daily-income-chart.tsx` | `GET /api/appointments` (mes y próximos), `GET /api/pets/{id}` |
| Agenda | `/[org]/agenda` | `src/features/appointments/appointments-page.tsx` con `view="agenda"` | Igual que Turnos |
| Turnos | `/[org]/turnos` | `appointments-page.tsx` con `view="table"`, `appointment-calendar.tsx`, `appointment-card.tsx`, `src/components/modals/appointments.tsx` | `GET/POST/PUT/DELETE /api/appointments`, `POST /{id}/complete`, `POST /{id}/reopen`, `GET /api/services`, `GET /api/pets` |
| Mascotas | `/[org]/mascotas` | `src/features/pets/components/pets-page.tsx`, `src/components/modals/pets.tsx` | `/api/pets` (CRUD, activar), `GET /api/clients`, `GET /api/breeds` |
| Clientes | `/[org]/clientes` | `src/app/[org]/(general)/clientes/page.tsx`, `src/components/modals/clients.tsx` | `/api/clients` (CRUD, activar, `?confirmDuplicate`) |
| Servicios | `/[org]/servicios` | `src/app/[org]/(general)/servicios/page.tsx`, `src/components/modals/services.tsx` | `GET/POST/PUT /api/services` |
| Razas | `/[org]/razas` | `src/app/[org]/(general)/razas/page.tsx` | `GET /api/breeds` (solo lectura) |
| Centro de ayuda | `/[org]/ayuda` | `src/app/[org]/(general)/ayuda/page.tsx` (temas fijos) | — |
| Configuración | `/[org]/configuracion` | `configuracion/layout.tsx` (encabezado y pestañas; al cambiar de pestaña solo el contenido muestra la carga, con `settings-content.tsx`), `configuracion/page.tsx` | Redirección: ADMIN → Personal; el resto → Mi cuenta |
| Configuración › Personal | `/[org]/configuracion/personal` | `configuracion/personal/page.tsx`, `src/components/modals/employees.tsx` | `/api/employees` (CRUD, activar), `GET /api/roles`, `GET /api/users` |
| Configuración › Usuarios | `/[org]/configuracion/usuarios` | `configuracion/usuarios/page.tsx`, `src/components/modals/users.tsx` | `/api/users` (CRUD, activar, `POST /{id}/password`), `GET /api/roles` |
| Configuración › Roles | `/[org]/configuracion/roles` | `configuracion/roles/page.tsx` (matriz de permisos fija) | `GET /api/roles` |
| Configuración › Mi cuenta | `/[org]/configuracion/cuenta` | `configuracion/cuenta/page.tsx`, `src/components/modals/account.tsx` | `POST /api/account/password`, `POST /api/account/logout-all`, `POST /api/auth/logout` |
| (redirección) | `/[org]/personal` | `src/app/[org]/(general)/personal/page.tsx` | → `/[org]/configuracion/personal` |
| (redirección) | `/[org]/usuarios` | `src/app/[org]/(general)/usuarios/page.tsx` | → `/[org]/configuracion/usuarios` |
| (redirección) | `/[org]/roles` | `src/app/[org]/(general)/roles/page.tsx` | → `/[org]/configuracion/roles` |
| (redirección) | `/[org]/cuenta` | `src/app/[org]/(general)/cuenta/page.tsx` | → `/[org]/configuracion/cuenta` |

Las rutas de Configuración son relativas a `src/app/[org]/(general)/`. Las redirecciones viejas se mantienen para no romper enlaces guardados.

## Agenda y Turnos

Son dos pantallas sobre los mismos datos y el mismo componente (`AppointmentsPage`):

- **Agenda:** tarjetas agrupadas por día, en un rango "Desde/Hasta" de hasta 62 días.
- **Turnos:** calendario (mes, semana, día, con arrastre para reprogramar) o tarjetas paginadas (`appointment-card.tsx`), con un selector entre los dos. Arranca en el calendario.

## Restricciones por rol

Ver la matriz en `docs/dominios/acceso/sesion-y-permisos.md`. Personal y Usuarios son solo para ADMIN; las pestañas se ocultan al resto.
