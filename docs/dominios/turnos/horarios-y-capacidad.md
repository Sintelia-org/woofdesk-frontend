---
fuentes:
  - src/features/schedule/schemas.ts
  - src/features/schedule/mock-store.ts
  - src/features/schedule/requests.ts
  - src/features/schedule/availability.ts
  - src/features/schedule/schedule-page.tsx
  - src/features/appointments/requests.ts
  - src/features/appointments/schemas.ts
  - src/components/modals/appointments.tsx
verificado: 2026-12-14
---

# Horarios, capacidad, duración y personal del turno

## Todo esto está simulado

- El backend **todavía no** guarda horarios, días sin atención, capacidad, duración del turno, personal asignado ni cancelaciones. El modelo propuesto está en `propuesta-modelo-agenda.md` (raíz del repo).
- Mientras tanto, esos datos viven en `localStorage` del navegador (`woofdesk:schedule-mock:v1`), en `src/features/schedule/mock-store.ts`, con datos de ejemplo: lunes a viernes de 9 a 18, sábados de 9 a 13, 2 perros a la vez, turnos de 1 h, Nochebuena desde las 13, Navidad y Año Nuevo cerrados.
- **No se comparten** entre dispositivos ni usuarios. Otro navegador ve los valores de ejemplo y los turnos sin duración propia (1 h) ni personal.
- Solo `src/features/schedule/requests.ts` y `src/features/appointments/requests.ts` leen el mock. Para pasar a la API se cambian esos dos archivos; los componentes no.
- Las requests simulan 250 ms de demora para ver los estados de carga.

## Horario de atención (Configuración › Horarios)

- Un rango por día de la semana (abre / cierra) o cerrado. Las horas son del reloj del local, no instantes.
- **Perros al mismo tiempo** (capacidad): de 1 a 12. Es un tope duro: no se puede superar.
- **Duración habitual**: la duración con la que arranca cada turno nuevo.
- Solo ADMIN: la pestaña se oculta al resto.

## Días y horarios sin atención

- **Todo el día**: rango de fechas inclusivo (feriados, vacaciones). En el código, `CLOSURE`.
- **Un horario**: un día con hora de inicio y fin (por ejemplo, cerrar a las 13). En el código, `BLOCK`. Hoy bloquea a todo el local, no a una persona.
- Motivo opcional, se muestra en el calendario.
- La lista de Configuración muestra solo los que no pasaron.

## Duración del turno

- **La duración es del turno**, no del servicio: cada turno se carga con la suya. Se descartó calcularla por servicio y tamaño porque varía demasiado (pelaje, estado del perro, comportamiento).
- Arranca con la duración habitual de la organización y se cambia con atajos (30 min a 3 h) o en minutos (15 a 720).
- La hora de fin (`endsAt`) se calcula: inicio + duración. Reprogramar o arrastrar conserva la duración.
- Los turnos guardados antes de esto (o desde otro navegador) duran 1 h (`FALLBACK_DURATION_MINUTES`).

## Personal asignado

- Cero, uno o varios empleados por turno. Se elige en el modal ("Quién lo atiende").
- `GET /api/employees` es **solo ADMIN**, así que solo el ADMIN puede asignar o cambiar. Recepción ve los asignados pero no los cambia. Con la API real hará falta una lista de personal visible para recepción.
- Se guarda el nombre junto al id, para mostrarlo sin pedir el personal.
- El ADMIN también asigna desde el Resumen ("Para resolver", pendiente "Sin empleado asignado"), con `assignEmployees`. Solo toca el dato simulado: no hace PUT del turno.

## Reglas al guardar o mover un turno

`checkSlot` (`src/features/schedule/availability.ts`) corre antes de crear, editar, arrastrar y volver a agendar un cancelado. Rechaza con un mensaje si:

1. El turno termina otro día.
2. El día está cerrado (día de la semana sin atención o cierre).
3. Empieza antes de abrir o termina después de cerrar.
4. Se superpone con un horario sin atención.
5. En algún momento del turno habría más perros que la capacidad. Cuenta el máximo simultáneo, no la cantidad de turnos que se tocan: con capacidad 2, uno de 9 a 10 y otro de 10 a 11 dejan lugar para uno de 9 a 11.

- Los cancelados no ocupan lugar.
- El modal muestra la hora de salida y el resultado en vivo ("queda lugar para 1 perro más"). Al guardar se vuelve a controlar, con los turnos recién pedidos.
- Compara horas del **dispositivo**. El backend tendrá que validar en la zona de la organización.

## Calendario

- En semana y día, el alto de cada turno es su duración (4rem por media hora). Los turnos que se superponen se reparten el ancho de la columna.
- Las horas cerradas, los días sin atención y los bloqueos se ven rayados (`closed-hatch`). No muestran el "+" para agregar.
- En el mes, los días cerrados se ven rayados con "Cerrado" y el motivo del cierre, o el primer horario bloqueado.
- Soltar un turno en una hora cerrada se rechaza con el mensaje de la regla.

## Problemas conocidos

- Cerrar un día o bajar la capacidad no avisa al guardar. Después, el Resumen marca como "Fuera del horario de atención" los turnos futuros que quedaron en un día cerrado, fuera de hora o en un bloqueo (hasta 31 días). Los que quedaron por encima de la capacidad no se marcan.
- Un turno eliminado fuera de esta UI deja sus datos simulados en el navegador. No molestan, pero no se limpian.
- Los turnos que se crean desde otro dispositivo no tienen duración ni personal en este.
