---
fuentes:
  - src/app/(auth)/registro/page.tsx
  - src/app/[org]/onboarding/page.tsx
  - src/features/onboarding/onboarding-page.tsx
  - src/features/onboarding/onboarding-steps.tsx
  - src/features/onboarding/onboarding-people.tsx
  - src/features/onboarding/requests.ts
  - src/features/onboarding/schemas.ts
  - src/features/onboarding/timezones.ts
  - src/features/session/session.common.ts
  - src/components/session-guard.tsx
  - src/features/dashboard/dashboard-page.tsx
  - backend:src/main/java/com/peluqueria/turnos/auth/RegistrationController.java
  - backend:src/main/java/com/peluqueria/turnos/auth/RegistrationService.java
  - backend:src/main/java/com/peluqueria/turnos/auth/RegisterRequest.java
  - backend:src/main/java/com/peluqueria/turnos/onboarding/OnboardingController.java
  - backend:src/main/java/com/peluqueria/turnos/onboarding/OnboardingService.java
  - backend:src/main/java/com/peluqueria/turnos/onboarding/OnboardingStatus.java
  - backend:src/main/java/com/peluqueria/turnos/organization/OrganizationController.java
  - backend:src/main/java/com/peluqueria/turnos/organization/OrganizationService.java
  - backend:src/main/java/com/peluqueria/turnos/security/OrganizationRequiredInterceptor.java
  - backend:src/main/resources/db/migration/V7__self_service_onboarding.sql
backend_ref: c434710
verificado: 2026-12-02
---

# Registro y onboarding

## Registro (`/registro`)

- `POST /api/auth/register` con `{ name, email, password }` (contraseña de 8 a 72). Responde 201 como el login y deja las cookies: la persona queda logueada.
- El backend le crea una **organización provisoria** ("Mi peluquería") y la deja como ADMIN. La organización figura como "sin crear" hasta el paso 1.
- Errores: 409 `DUPLICATE_EMAIL` (el mail es único en todo el sistema) y 429 `TOO_MANY_ATTEMPTS` (5 registros por IP por hora, con `retryAfterSeconds`).

## Estado del onboarding

- Viene en `GET /api/auth/me` → `onboarding`, **solo para ADMIN** (`null` para el resto): `{ organizationCreated, steps: [{ key, name, done }] }`.
- Los POST de pasos devuelven el estado actualizado. La UI lo guarda en la cache de `["session"]` sin volver a pedir `/me`.

## Paso 1: crear la peluquería (obligatorio)

- `POST /api/organization` con `{ name, timezone }` (zona IANA). Devuelve `{ organization, onboarding }`.
- Solo una vez: después da 409 `ORGANIZATION_ALREADY_CREATED`, y los cambios van por `PUT /api/organization`. El onboarding usa PUT si el paso ya está hecho.
- **Hasta crearla, el backend responde 403 `ORGANIZATION_REQUIRED` a todo**, salvo `/me`, `POST /api/organization`, cambio de contraseña y logout. Por eso:
  - `homeHref` y `SessionGuard` mandan a `/{orgId}/onboarding` cuando `organizationCreated` es `false`;
  - el onboarding vive fuera de `(general)`, sin menú;
  - las consultas del onboarding (servicios, usuarios, clientes…) se habilitan recién con la organización creada.
- La zona horaria define qué es "un día" en la agenda y en los filtros de la API (ver `docs/dominios/turnos/fechas-y-calendario.md`). La lista ofrece países de la región más la zona del dispositivo.

## Pasos opcionales

- Catálogo global del backend, en orden: `services`, `team`, `clients`, `first_appointment`. Se agregan con migraciones: una clave nueva se muestra con su `name` y un cuerpo genérico.
- `POST /api/onboarding/steps/{key}` marca un paso. **Completar y omitir es lo mismo**: el backend no distingue ni deduce los pasos de los datos; los marca el frontend.
- `POST /api/onboarding/skip-all` marca todos. No saltea el paso 1.
- Solo ADMIN. Los pendientes no bloquean nada.

| Paso         | Qué ofrece la pantalla                                                                                                                             | Con qué                                                                     |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| Servicios    | Lista con los servicios típicos (un clic los suma) y debajo los que no son típicos, en "Creados por vos"; "Agregar otro servicio"                  | `POST /api/services`, `ServiceModal`                                        |
| Equipo       | Dos listas: usuarios (con acceso) y personal que atiende turnos. Agregar y editar abren los modales; quitar desactiva, con confirmación en la fila | `UserModal`, `EmployeeModal`, `POST /api/{users,employees}/{id}/deactivate` |
| Clientes     | Lista con buscador (búsqueda del backend), los perros de cada cliente con su tamaño, editar y desactivar en la fila; agregar cliente y perro       | `ClientModal`, `PetModal`, `POST /api/clients/{id}/deactivate`              |
| Primer turno | Agendar un turno; al guardarlo marca el paso solo                                                                                                  | `CreateAppointmentModal` con `onCreated`                                    |

- Las listas de Equipo y Clientes traen una página de hasta 100 filas (el máximo del backend): alcanza para una peluquería que recién arranca. "Quitar" desactiva; el backend nunca borra personas.
- Los servicios no tienen precio: el precio se carga en cada turno (ver `docs/dominios/turnos/precios-y-ajustes.md`).
- "Terminar más tarde" vuelve al Resumen. El Resumen muestra los pasos pendientes con "Seguir configurando" mientras falte alguno.

## Diseño

- Basado en las mesas de trabajo de onboarding del artefacto de Claude Design. Del diseño quedaron afuera los datos que el backend no guarda: dirección, WhatsApp del local, modalidad de atención, horarios por día, mesas simultáneas, duración de los turnos, precios por tamaño e importación de planillas. En Equipo y Clientes, los formularios son los modales existentes y no formularios dentro de la lista, como en el diseño, porque el alta de usuario necesita contraseña y la de mascota más datos.

## Problemas conocidos

- Las organizaciones provisorias que nadie termina de crear no se borran solas (OA-26 del SRS del backend).
- Los usuarios que se crean en el paso Equipo reciben una contraseña inicial puesta por el admin; no hay invitación por mail.
