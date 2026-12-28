---
fuentes:
  - src/features/appointments/appointments-page.tsx
  - src/features/appointments/requests.ts
  - src/features/appointments/schemas.ts
  - src/components/modals/appointments.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentController.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentService.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentState.java
backend_ref: 0f52ed1
verificado: 2026-12-28
---

# Estados y acciones de un turno

## Estados

- Son tres: `SCHEDULED` (agendado), `COMPLETED` (completado) y `CANCELLED` (cancelado).
- Sin filtro de estado, la API devuelve también los cancelados.
- Un turno que no se hace se **cancela** (con motivo opcional) y queda en la agenda, tachado. Eliminar queda para errores de carga.
- Un turno nuevo nace `SCHEDULED`. Editarlo nunca cambia el estado.

## Quién puede qué

| Acción                                    | Roles               | Condición                                                    | Error del backend                                                           |
| ----------------------------------------- | ------------------- | ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Ver                                       | Todos               | —                                                            | —                                                                           |
| Crear                                     | ADMIN, RECEPTIONIST | Mascota y cliente activos                                    | 422 si alguno está inactivo                                                 |
| Editar                                    | ADMIN, RECEPTIONIST | Solo `SCHEDULED`                                             | 409 `APPOINTMENT_COMPLETED`                                                 |
| Completar                                 | ADMIN               | Solo `SCHEDULED`                                             | 409 `APPOINTMENT_COMPLETED`                                                 |
| Cancelar                                  | ADMIN, RECEPTIONIST | Solo `SCHEDULED`; libera su lugar y conserva los datos       | 409 `APPOINTMENT_COMPLETED` o `APPOINTMENT_CANCELLED`                       |
| Asignar personal                          | ADMIN, RECEPTIONIST | Solo `SCHEDULED`                                             | 409 igual que cancelar; 422 si el empleado está desactivado                 |
| Volver a agendar un cancelado (`restore`) | ADMIN               | Solo `CANCELLED`; si el horario sigue libre. Borra el motivo | 409 `APPOINTMENT_NOT_CANCELLED`, `OUTSIDE_BUSINESS_HOURS` o `SCHEDULE_FULL` |
| Volver a agendar un completado (`reopen`) | ADMIN               | Solo `COMPLETED`; no controla el horario                     | 409 `APPOINTMENT_NOT_COMPLETED`                                             |
| Eliminar                                  | ADMIN               | Solo `SCHEDULED`; es permanente                              | 409 `APPOINTMENT_COMPLETED`                                                 |

- Cancelar, asignar personal, `restore` y el control de horario y capacidad: probado contra el backend de la rama `feature/agenda-y-ventas` (2026-12-28). Hasta que se una, `origin/main` no los tiene.
- Para corregir un turno completado o cancelado, primero se vuelve a agendar y después se edita.
- El Resumen ("Para resolver") ofrece Completar y Cancelar para los agendados de días anteriores, con el mismo modal y los mismos permisos.
- El botón es el mismo, "Volver a agendar"; el modal elige `restore` o `reopen` según el estado.
- Editar, completar o eliminar uno cancelado responde 409 `APPOINTMENT_CANCELLED`.
- El motivo de la cancelación es opcional, hasta 250 caracteres.
- El backend controla el horario de atención y la capacidad al crear, reprogramar y volver a agendar un cancelado (ver `docs/dominios/turnos/horarios-y-capacidad.md`).
- Editar un turno cuya mascota o cliente ya están inactivos se permite, mientras no se cambie la mascota.

## Completar y forma de pago

- `POST /api/appointments/{id}/complete` con `{ paymentMethod }`. Es opcional.
- Si llega `null`, el backend **conserva** la forma de pago que ya tenía. Elegir "Sin registrar" al completar no borra una forma de pago cargada antes.
- En cambio, en un PUT, `paymentMethod` omitido o `null` **la borra**.

## Bloqueo optimista (`version`)

- El detalle trae `version`. El frontend la manda en cada PUT.
- Si no coincide, el backend responde 409 `APPOINTMENT_MODIFIED` con `currentVersion`.
- Sin `version` el backend no controla. Mandala siempre.
- El modal de edición se monta con `key={id-version}`, así se reinicia cuando cambia la versión.

## Reprogramar arrastrando (calendario de Turnos)

- `rescheduleAppointment` primero hace GET del detalle y después un **PUT completo**: servicios, precios, ajustes con sus `id`, `info`, forma de pago, duración, personal y `version`. Un PUT parcial borraría datos. La duración y el personal no cambian. Si el horario no está disponible, el backend responde 409 y se muestra su `detail`.
- Antes de enviar, revalida el detalle con `appointmentInputSchema`.
- Mientras se guarda, el turno se muestra en el horario nuevo (derivado de la mutación). Se bloquean otros movimientos, la navegación y la creación.
- Al terminar se invalida `["appointments", orgId]`. Si falla, el turno vuelve a su lugar al refrescar.
- Los turnos completados y los roles de solo lectura no se pueden arrastrar.

## Cache

- Todas las claves de turnos empiezan con `["appointments", orgId]`. Cada mutación invalida ese prefijo entero.
- Editar un cliente, una mascota o un servicio también invalida turnos, porque los nombres aparecen en ellos.

## Problemas conocidos

- Si el detalle guardado no pasa `appointmentInputSchema`, el error del cliente se muestra como "La respuesta del servidor no tiene el formato esperado".
- Un error al arrastrar se muestra dos veces: como toast y como alerta en la vista.
- Las acciones del detalle se buscan en la lista filtrada. Si el turno abierto ya no está en el filtro, no aparecen acciones.
- En el modal de edición de un turno completado, el botón "Cancelar" también queda deshabilitado.
