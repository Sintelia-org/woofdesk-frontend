---
fuentes:
  - src/features/schedule/schemas.ts
  - src/features/schedule/requests.ts
  - src/features/schedule/availability.ts
  - src/features/schedule/schedule-page.tsx
  - src/features/appointments/requests.ts
  - src/features/appointments/schemas.ts
  - src/features/employees/requests.ts
  - src/components/modals/appointments.tsx
verificado: 2026-12-28
---

# Horarios, capacidad, duración y personal del turno

Todo se guarda en el backend (`/api/schedule`, `/api/schedule/exceptions` y los campos del turno). Los endpoints y códigos están en `docs/backend/contrato.md`. **El backend decide si un turno entra**; el navegador solo avisa.

Probado contra el backend de la rama `feature/agenda-y-ventas` (2026-12-28). Hasta que se una, `origin/main` no tiene estos endpoints.

## Horario de atención (Configuración › Horarios)

- Un rango por día de la semana (abre / cierra) o cerrado. Las horas son del reloj del local (`HH:mm`), no instantes.
- **Perros al mismo tiempo** (capacidad): de 1 a 12. Es un tope duro: no se puede superar ni forzar.
- **Duración habitual**: la duración con la que arranca cada turno nuevo.
- Se guarda todo junto (`PUT` reemplaza). No toca los turnos ya dados.
- Solo ADMIN: la pestaña se oculta al resto.

### Organización sin horario guardado (`configured: false`)

- `GET /api/schedule` devuelve un horario **sugerido**, que no está guardado. Configuración › Horarios lo muestra con un aviso y permite guardarlo sin cambiarlo.
- Hasta el primer guardado **no se aplican** día cerrado, horario ni capacidad. Sí se respetan los días y horarios sin atención, y que el turno termine el mismo día.
- En el código, `daySchedule` devuelve `hours: null` y `checkSlot`, `capacity: null`. No uses `days` ni `capacity` sin mirar `configured`.
- El calendario no marca horas cerradas. "¿Cuándo hay lugar?" no lista horarios: avisa que falta cargarlo.

## Días y horarios sin atención

- **Todo el día**: rango de fechas inclusivo (feriados, vacaciones). En el código, `CLOSURE`.
- **Un horario**: un día con hora de inicio y fin (por ejemplo, cerrar a las 13). En el código, `BLOCK`. Bloquea a todo el local, no a una persona.
- Motivo opcional, hasta 150 caracteres; se muestra en el calendario.
- **Sin `from`, el GET trae solo de hoy en adelante.** Configuración lo usa así. El calendario manda el rango visible, porque muestra fechas pasadas; el formulario de turno manda el día elegido, y el Resumen, de hoy a 31 días.
- Son fechas del calendario, no instantes: el rango no lleva el margen de ±2 días de los turnos.

## Duración del turno

- **La duración es del turno**, no del servicio: cada turno se carga con la suya. Se descartó calcularla por servicio y tamaño porque varía demasiado (pelaje, estado del perro, comportamiento).
- Arranca con la duración habitual de la organización y se cambia con atajos (30 min a 3 h) o en minutos (15 a 720).
- Se manda `durationMinutes`; la hora de fin (`endsAt`) la calcula el backend. Reprogramar o arrastrar conserva la duración.

## Personal asignado

- Cero, uno o varios empleados por turno (`employeeIds`). ADMIN y RECEPTIONIST eligen en el modal ("Quién lo atiende") o desde el Resumen ("Para resolver").
- La lista sale de `GET /api/employees/options`: solo activos, visible para todos los roles. `/api/employees` sigue siendo solo ADMIN y es para la pantalla de Personal.
- Un empleado desactivado que ya estaba asignado se muestra como "Inactivo" y se puede conservar o quitar. No se puede asignar uno desactivado que no estaba (422).
- Desde el Resumen se usa `PUT /api/appointments/{id}/employees`, que reemplaza la lista y no toca el resto del turno.
- Desactivar o editar un empleado invalida `["employees", orgId]`, que incluye `options`. Editarlo también invalida los turnos, porque muestran su nombre.

## Reglas al guardar o mover un turno

El backend controla al crear, al volver a agendar un cancelado y al editar **si cambia el inicio o la duración**. Rechaza con 409 y un `detail` que la UI muestra tal cual:

1. El turno termina otro día.
2. El día tiene un cierre.
3. Ese día de la semana no se atiende.
4. Empieza antes de abrir o termina después de cerrar.
5. Se superpone con un horario sin atención.
6. En algún momento del turno habría más perros que la capacidad (`SCHEDULE_FULL`). Cuenta el máximo simultáneo, no la cantidad de turnos que se tocan: con capacidad 2, uno de 9 a 10 y otro de 10 a 11 dejan lugar para uno de 9 a 11.

- Los cancelados no ocupan lugar.
- `checkSlot` (`availability.ts`) repite estas reglas **solo como aviso en vivo** del modal ("queda lugar para 1 perro más") y para los paneles del Resumen. Nunca bloquea el guardado: no vuelvas a poner un control previo.
- `checkSlot` compara horas del **dispositivo**; el backend, las de la organización. Si las zonas difieren, el aviso puede no coincidir con la respuesta.
- Al editar, si la persona no tocó la fecha se manda el instante original, para que el backend no lo tome como un cambio de horario.

## Calendario

- En semana y día, el alto de cada turno es su duración (4rem por media hora). Los turnos que se superponen se reparten el ancho de la columna.
- Las horas cerradas, los días sin atención y los bloqueos se ven rayados (`closed-hatch`). No muestran el "+" para agregar.
- En el mes, los días cerrados se ven rayados con "Cerrado" y el motivo del cierre, o el primer horario bloqueado.
- Soltar un turno en una hora cerrada lo rechaza el backend, y se muestra su mensaje.
- Si el horario no carga, el calendario avisa que no puede marcar lo cerrado.

## Problemas conocidos

- Cerrar un día o bajar la capacidad no avisa al guardar. Después, el Resumen marca como "Fuera del horario de atención" los turnos futuros que quedaron en un día cerrado, fuera de hora o en un bloqueo (hasta 31 días). Los que quedaron por encima de la capacidad no se marcan.
