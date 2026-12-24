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
verificado: 2026-12-21
---

# Estados y acciones de un turno

## Estados

- En el backend hay dos: `SCHEDULED` (agendado) y `COMPLETED` (completado).
- La UI suma `CANCELLED` (cancelado), **simulado en el navegador** hasta que el backend lo implemente (ver `docs/dominios/turnos/horarios-y-capacidad.md`). Para la API, un cancelado sigue `SCHEDULED`: `getAppointments` pide `SCHEDULED` y filtra.
- Un turno que no se hace se **cancela** (con motivo opcional) y queda en la agenda, tachado. Eliminar queda para errores de carga.
- Un turno nuevo nace `SCHEDULED`. Editarlo nunca cambia el estado.

## Quién puede qué

| Acción                                   | Roles               | Condición                                   | Error del backend               |
| ---------------------------------------- | ------------------- | ------------------------------------------- | ------------------------------- |
| Ver                                      | Todos               | —                                           | —                               |
| Crear                                    | ADMIN, RECEPTIONIST | Mascota y cliente activos                   | 422 si alguno está inactivo     |
| Editar                                   | ADMIN, RECEPTIONIST | Solo `SCHEDULED`                            | 409 `APPOINTMENT_COMPLETED`     |
| Completar                                | ADMIN               | Solo `SCHEDULED`                            | 409 `APPOINTMENT_COMPLETED`     |
| Cancelar (simulado)                      | ADMIN, RECEPTIONIST | Solo `SCHEDULED`; libera su lugar           | Mensaje del cliente             |
| Volver a agendar un cancelado (simulado) | ADMIN               | Solo `CANCELLED`; si el horario sigue libre | Mensaje de `checkSlot`          |
| Volver a agendar (reabrir)               | ADMIN               | Solo `COMPLETED`                            | 409 `APPOINTMENT_NOT_COMPLETED` |
| Eliminar                                 | ADMIN               | Solo `SCHEDULED`; es permanente             | 409 `APPOINTMENT_COMPLETED`     |

- Para corregir un turno completado o cancelado, primero se vuelve a agendar y después se edita.
- El Resumen ("Para resolver") ofrece Completar y Cancelar para los agendados de días anteriores, con el mismo modal y los mismos permisos.
- Crear, editar, arrastrar y volver a agendar controlan antes el horario de atención y la capacidad (ver `docs/dominios/turnos/horarios-y-capacidad.md`).
- Editar un turno cuya mascota o cliente ya están inactivos se permite, mientras no se cambie la mascota.
- El backend no controla superposiciones. La UI limita los turnos simultáneos a la capacidad de la peluquería, pero un cliente que llame a la API directo no tiene ese límite.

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

- `rescheduleAppointment` primero hace GET del detalle, controla el horario con la duración del turno y después hace un **PUT completo**: servicios, precios, ajustes con sus `id`, `info`, forma de pago y `version`. Un PUT parcial borraría datos. La duración y el personal no cambian.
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
