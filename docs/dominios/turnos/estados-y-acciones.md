---
fuentes:
  - src/features/appointments/appointments-page.tsx
  - src/features/appointments/requests.ts
  - src/components/modals/appointments.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentController.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentService.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentState.java
backend_ref: 0f52ed1
verificado: 2026-11-27
---

# Estados y acciones de un turno

## Estados

- Solo hay dos: `SCHEDULED` (agendado) y `COMPLETED` (completado).
- **No existe "cancelado".** Un turno que no se hace se elimina.
- Un turno nuevo nace `SCHEDULED`. Editarlo nunca cambia el estado.

## Quién puede qué

| Acción | Roles | Condición | Error del backend |
| --- | --- | --- | --- |
| Ver | Todos | — | — |
| Crear | ADMIN, RECEPTIONIST | Mascota y cliente activos | 422 si alguno está inactivo |
| Editar | ADMIN, RECEPTIONIST | Solo `SCHEDULED` | 409 `APPOINTMENT_COMPLETED` |
| Completar | ADMIN | Solo `SCHEDULED` | 409 `APPOINTMENT_COMPLETED` |
| Volver a agendar (reabrir) | ADMIN | Solo `COMPLETED` | 409 `APPOINTMENT_NOT_COMPLETED` |
| Eliminar | ADMIN | Solo `SCHEDULED`; es permanente | 409 `APPOINTMENT_COMPLETED` |

- Para corregir un turno completado, primero se reabre y después se edita.
- Editar un turno cuya mascota o cliente ya están inactivos se permite, mientras no se cambie la mascota.
- El backend no controla superposiciones: varios turnos pueden tener el mismo horario.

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

- `rescheduleAppointment` primero hace GET del detalle y después un **PUT completo**: servicios, precios, ajustes con sus `id`, `info`, forma de pago y `version`. Un PUT parcial borraría datos.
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
