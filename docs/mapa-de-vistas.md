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
  - src/features/schedule/requests.ts
verificado: 2026-12-21
---

# Mapa de vistas

Del nombre que usa la gente (o un ticket) a la ruta, los archivos y los endpoints. `[org]` es el id numérico de la organización y solo se usa para mostrar (ver `docs/backend/contrato.md`).

## Menú lateral

- **Gestión:** Resumen, Turnos, Mascotas, Clientes.
- **Negocio:** Servicios, Razas.
- **Ajustes:** Configuración.
- **Pie:** "Centro de ayuda", el nombre del usuario (lleva a Mi cuenta) y "Cerrar sesión".
- El menú sale de `src/utils/sections.ts`; escritorio y celular usan la misma lista.
- En escritorio se puede contraer con el botón redondo del borde ("Contraer menú" / "Expandir menú"): queda una barra de íconos con el ícono de la marca, las iniciales de la organización, separadores entre grupos y el nombre de cada ítem en un tooltip. No se recuerda al recargar. En celular el menú siempre se abre completo.

## Vistas

| Nombre en la UI                      | Ruta                            | Archivos clave                                                                                                                                                                                                                                  | Endpoints                                                                                                                                                                      |
| ------------------------------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| (entrada)                            | `/`                             | `src/app/page.tsx`                                                                                                                                                                                                                              | `GET /api/auth/me`; decide entre login, onboarding (`homeHref`) y dashboard                                                                                                    |
| Login / "Hola de nuevo."             | `/login`                        | `src/app/(auth)/login/page.tsx`; golden 3D con tramado (4 escenas): `dither-salon.tsx` (línea de tiempo); motor aparte: `salon-3d.ts`, `golden.ts`, `choreography.ts`, `motion.ts`; `RecoveryPasswordModal` en `src/components/modals/auth.tsx` | `POST /api/auth/login`, `POST /api/auth/forgot-password`                                                                                                                       |
| Crear cuenta / "Abrí tu peluquería." | `/registro`                     | `src/app/(auth)/registro/page.tsx` (misma escena 3D que el login)                                                                                                                                                                               | `POST /api/auth/register`                                                                                                                                                      |
| Configuración inicial (onboarding)   | `/[org]/onboarding`             | `src/features/onboarding/onboarding-page.tsx`, `onboarding-steps.tsx`; fuera de `(general)`, sin menú                                                                                                                                           | `POST`/`GET`/`PUT /api/organization`, `POST /api/onboarding/steps/{key}`, `POST /api/onboarding/skip-all`, y los de servicios, usuarios, personal, clientes, mascotas y turnos |
| Elegí una contraseña nueva           | `/reset-password`               | `src/app/(auth)/reset-password/page.tsx`                                                                                                                                                                                                        | `POST /api/auth/reset-password` con `?token` del mail                                                                                                                          |
| Resumen                              | `/[org]/dashboard`              | `src/features/dashboard/dashboard-page.tsx` (con el aviso de pasos pendientes del onboarding), `daily-income-chart.tsx`, paneles del día en `today-agenda.tsx`, `free-slots.tsx`, `pending-queue.tsx` (cuentas en `agenda-insights.ts`)         | `GET /api/appointments` (mes, y −28/+31 días para los paneles del día), `GET /api/pets/{id}`, `GET /api/employees` (solo ADMIN); horario simulado                              |
| Turnos                               | `/[org]/turnos`                 | `src/features/appointments/appointments-page.tsx`, `appointment-calendar.tsx`, `appointment-card.tsx`, `src/components/modals/appointments.tsx`                                                                                                 | `GET/POST/PUT/DELETE /api/appointments`, `POST /{id}/complete`, `POST /{id}/reopen`, `GET /api/services`, `GET /api/pets`                                                      |
| Mascotas                             | `/[org]/mascotas`               | `src/features/pets/components/pets-page.tsx`, `pets-summary.tsx`, `src/components/modals/pets.tsx`                                                                                                                                              | `/api/pets` (CRUD, activar), `GET /api/clients`, `GET /api/breeds`                                                                                                             |
| Clientes                             | `/[org]/clientes`               | `src/app/[org]/(general)/clientes/page.tsx`, `src/features/clients/components/clients-summary.tsx`, `src/components/modals/clients.tsx`                                                                                                         | `/api/clients` (CRUD, activar, `?confirmDuplicate`)                                                                                                                            |
| Servicios                            | `/[org]/servicios`              | `src/app/[org]/(general)/servicios/page.tsx`, `src/components/modals/services.tsx`                                                                                                                                                              | `GET/POST/PUT /api/services`                                                                                                                                                   |
| Razas                                | `/[org]/razas`                  | `src/app/[org]/(general)/razas/page.tsx`                                                                                                                                                                                                        | `GET /api/breeds` (solo lectura)                                                                                                                                               |
| Centro de ayuda                      | `/[org]/ayuda`                  | `src/app/[org]/(general)/ayuda/page.tsx` (temas fijos)                                                                                                                                                                                          | —                                                                                                                                                                              |
| Configuración                        | `/[org]/configuracion`          | `configuracion/layout.tsx` (encabezado y pestañas; al cambiar de pestaña solo el contenido muestra la carga, con `settings-content.tsx`), `configuracion/page.tsx`                                                                              | Redirección: ADMIN → Personal; el resto → Mi cuenta                                                                                                                            |
| Configuración › Personal             | `/[org]/configuracion/personal` | `configuracion/personal/page.tsx`, `src/components/modals/employees.tsx`                                                                                                                                                                        | `/api/employees` (CRUD, activar), `GET /api/roles`, `GET /api/users`                                                                                                           |
| Configuración › Usuarios             | `/[org]/configuracion/usuarios` | `configuracion/usuarios/page.tsx`, `src/components/modals/users.tsx`                                                                                                                                                                            | `/api/users` (CRUD, activar, `POST /{id}/password`), `GET /api/roles`                                                                                                          |
| Configuración › Horarios             | `/[org]/configuracion/horarios` | `configuracion/horarios/page.tsx`, `src/features/schedule/schedule-page.tsx` (solo ADMIN)                                                                                                                                                       | Ninguno: simulado en el navegador (`src/features/schedule/mock-store.ts`)                                                                                                      |
| Configuración › Roles                | `/[org]/configuracion/roles`    | `configuracion/roles/page.tsx` (matriz de permisos fija)                                                                                                                                                                                        | `GET /api/roles`                                                                                                                                                               |
| Configuración › Mi cuenta            | `/[org]/configuracion/cuenta`   | `configuracion/cuenta/page.tsx`, `src/components/modals/account.tsx`                                                                                                                                                                            | `POST /api/account/password`, `POST /api/account/logout-all`, `POST /api/auth/logout`                                                                                          |
| (redirección)                        | `/[org]/personal`               | `src/app/[org]/(general)/personal/page.tsx`                                                                                                                                                                                                     | → `/[org]/configuracion/personal`                                                                                                                                              |
| (redirección)                        | `/[org]/agenda`                 | `src/app/[org]/(general)/agenda/page.tsx` (la vista Agenda se unió a Turnos)                                                                                                                                                                    | → `/[org]/turnos`                                                                                                                                                              |
| (redirección)                        | `/[org]/usuarios`               | `src/app/[org]/(general)/usuarios/page.tsx`                                                                                                                                                                                                     | → `/[org]/configuracion/usuarios`                                                                                                                                              |
| (redirección)                        | `/[org]/roles`                  | `src/app/[org]/(general)/roles/page.tsx`                                                                                                                                                                                                        | → `/[org]/configuracion/roles`                                                                                                                                                 |
| (redirección)                        | `/[org]/cuenta`                 | `src/app/[org]/(general)/cuenta/page.tsx`                                                                                                                                                                                                       | → `/[org]/configuracion/cuenta`                                                                                                                                                |

Las rutas de Configuración son relativas a `src/app/[org]/(general)/`. Las redirecciones viejas se mantienen para no romper enlaces guardados.

## Turnos

Una sola pantalla (`AppointmentsPage`) con un selector entre dos presentaciones. Arranca en el calendario.

- **Calendario:** mes, semana o día, con arrastre para reprogramar.
- **Tarjetas:** rango "Desde/Hasta" de hasta 62 días, paginadas y agrupadas por día (`AppointmentCard` y `AppointmentDays` en `appointment-card.tsx`).

Antes existía una vista Agenda aparte. Se eliminó porque era igual a Tarjetas sin paginación; `/[org]/agenda` redirige a `/[org]/turnos`.

## Restricciones por rol

Ver la matriz en `docs/dominios/acceso/sesion-y-permisos.md`. Personal, Usuarios y Horarios son solo para ADMIN; las pestañas se ocultan al resto.
