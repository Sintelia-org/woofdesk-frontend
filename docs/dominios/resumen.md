---
fuentes:
  - src/features/dashboard/dashboard-page.tsx
  - src/features/dashboard/agenda-insights.ts
  - src/features/dashboard/today-agenda.tsx
  - src/features/dashboard/free-slots.tsx
  - src/features/dashboard/pending-queue.tsx
  - src/features/dashboard/daily-income-chart.tsx
  - src/features/dashboard/panel.tsx
  - src/features/dashboard/rolling-number.tsx
  - src/features/dashboard/example-data.ts
  - src/features/dashboard/example-agenda.ts
  - src/features/schedule/availability.ts
  - src/components/date.tsx
  - src/features/session/session.common.ts
verificado: 2026-12-21
---

# Resumen (dashboard)

## Orden de la pantalla

1. Encabezado con el selector de fecha (define el mes) y "Nuevo turno".
2. Aviso del onboarding, si corresponde.
3. Los 4 totales del mes: "Ganancia del mes" como tarjeta destacada (fondo oscuro, barra con la parte que viene de turnos y la de ventas) y las otras tres con el mismo degradé suave. Todas compactas y alineadas a la izquierda: ícono de color (sin fondo) y título, debajo el valor, y el detalle ("completados y programados", "ventas en el petshop", etc.) al pie de la tarjeta, así queda alineado en toda la fila.
4. Los paneles del día, en filas de cinco columnas:
   - Fila 1: "Próximos turnos" (dos columnas) | "Para resolver" (tres).
   - Fila 2: "¿Cuándo hay lugar?" a lo ancho.
   - Los roles sin "Para resolver" ven "Próximos turnos" | "¿Cuándo hay lugar?" en la misma fila.
5. El gráfico de ganancia del mes.

Las columnas dependen del ancho del contenido (container queries sobre la página), no del de la pantalla: con el menú lateral abierto, una pantalla grande puede mostrar todo apilado. Los totales muestran "Ganancia del mes" a lo ancho y las otras tres en fila desde `@2xl`, y las cuatro en una fila desde `@5xl` (la destacada, más ancha); los paneles del día pasan a 5 columnas desde `@4xl`. Por debajo, todo se apila en el mismo orden.

El selector de fecha solo cambia los totales y el gráfico. Los paneles del día siempre muestran hoy.

## Qué es real y qué es de ejemplo

El backend no tiene endpoints de ventas, caja, reportes, horas trabajadas ni recordatorios. Se decidió mostrar datos de ejemplo fijos hasta que existan. **No inventes endpoints para estos datos.**

| Dato                                                                   | Origen                                                                                                                           |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Turnos del mes (completados y programados)                             | Real: turnos del mes elegido                                                                                                     |
| Ganancia de turnos                                                     | Real: suma de `netPrice` de los completados                                                                                      |
| Días con turnos                                                        | Real                                                                                                                             |
| Gráfico diario (ganancia, completados, programados)                    | Real                                                                                                                             |
| Ganancia por ventas y cantidad de ventas                               | **Ejemplo fijo** (`example-data.ts`)                                                                                             |
| Horas trabajadas                                                       | **Ejemplo fijo**                                                                                                                 |
| Paneles del día (agenda, lugares libres, pendientes)                   | Turnos reales, con duración, personal, cancelación y horarios **simulados** (ver `docs/dominios/turnos/horarios-y-capacidad.md`) |
| Hora de salida de los turnos (en el detalle)                           | `endsAt` del turno: duración **simulada**                                                                                        |
| Botón "Enviar recordatorio" (campana de cada fila y botón del detalle) | Deshabilitado ("Próximamente")                                                                                                   |

Los turnos cancelados (simulados) no cuentan como completados ni como programados, y no ocupan lugar.

### Agenda de ejemplo (para revisar el diseño)

Con `SHOW_EXAMPLE_AGENDA = true` en `example-agenda.ts`, el Resumen no pide turnos, horario ni personal a la API: usa una agenda inventada, armada alrededor de la fecha de hoy. Arriba aparece el aviso "Datos de ejemplo".

- Cubre 40 días atrás y 31 adelante: totales, gráfico, "Próximos turnos" con superposiciones que llenan la capacidad, un turno cancelado y un bloqueo de 13 a 14, un feriado en 3 días y los tres tipos de "Para resolver".
- Horario: lunes a viernes de 9 a 18, sábados de 9 a 13, domingos cerrado, capacidad 2. Personal: Sofía, Nico y Valen (solo lo ve el ADMIN, como con datos reales).
- Los ids son negativos: completar, cancelar, asignar o ver la raza de esos turnos falla en la API. "Agendar" desde "¿Cuándo hay lugar?" crea un turno real.
- **Hay que apagarlo (`false`) antes de publicar.**

## Fecha elegida

- El selector es un día, no un mes. El mes de ese día define todos los totales y el gráfico.
- El día elegido queda marcado en el gráfico. Tocar una barra cambia la fecha del selector. El gráfico es controlado (`selectedIndex` y `onSelect`).
- Arranca en el día de hoy.

## Aviso del onboarding

- Para el ADMIN con pasos opcionales pendientes, arriba de los totales aparece "Te faltan N pasos…" con los pasos (los hechos, tachados) y "Seguir configurando", que lleva a `/[org]/onboarding`.
- Sale de `onboarding` en `/me`; no pide nada extra. Ver `docs/dominios/onboarding.md`.

## Paneles del día

Todos salen de un solo pedido de turnos: 28 días atrás y 31 adelante (el límite de la API es 62), más el horario y los días sin atención. Las cuentas están en `agenda-insights.ts` y usan las mismas reglas que el formulario de turnos (`daySchedule` y `checkSlot`), así que lo que el Resumen ofrece como libre, el formulario lo acepta. Cada panel tiene una cabecera con el color de su tema y un ícono propio (título, ícono y color se definen en `panel.tsx`). Si ese pedido falla, se muestra un solo error con "Reintentar" en el lugar de "Próximos turnos" y se ocultan los demás paneles que dependen de él.

### Próximos turnos

- Reemplaza al panel "Agenda de hoy", que se quitó. Sale del mismo pedido que los demás paneles (`upcomingDays` en `agenda-insights.ts`); ya no hay un pedido aparte de próximos turnos.
- Diseño "Almanaque al costado" (variante D): hoy siempre, y después los próximos 5 días que tienen turnos (hasta 31 días adelante). Los cancelados no aparecen; de hoy se ven también los completados.
- Cada día es un bloque con su fecha en el margen: "Hoy" o el día abreviado, el número grande y cuántos turnos tiene ("–" si hoy no se atiende). El margen queda fijo mientras se scrollea ese día.
- Cada turno es una fila que abre el detalle: círculo con la inicial de la mascota (su color sale del nombre, así se repite de un día a otro), nombre y "Mant." si es de mantenimiento, servicios y quién atiende ("sin asignar" en ámbar), y a la derecha la hora de entrada y de salida. Los completados llevan un tilde sobre el círculo y el texto atenuado.
- El recordatorio (deshabilitado) quedó solo en el detalle del turno, no en cada fila.
- Hoy lleva una marca con la hora actual: una pastilla con la hora y una línea coral.
- Con el contenido ancho, la altura de la fila la marca "Para resolver" (mínimo 24rem) y la lista scrollea adentro. Al cargar, se desplaza hasta la marca de "Ahora". En anchos chicos la lista se ve entera.

### ¿Cuándo hay lugar?

- Diseño "Semana arriba, horarios del día abajo" (variante B). Responde cuántos turnos entran, qué día, en qué horarios y cuántos perros más entran en cada horario, sin escribirlo como respuesta.
- Busca cada media hora desde la apertura dónde entra un turno de la duración elegida (arranca con la duración habitual; se cambia con el selector), desde ahora y por 4 semanas.
- Se ve una semana por vez: hoy y los 6 días siguientes. Las flechas pasan a la semana siguiente o vuelven, nunca antes de hoy. Llega hasta 4 semanas porque el pedido de turnos del Resumen trae 31 días adelante; para ir más lejos habría que pedir más.
- Arriba, cuántos turnos de esa duración entran en esos 7 días y el primer lugar libre ("Primer lugar: Mañana a las 09:00 (1 lugar)"); tocarlo salta a ese día.
- Siete hojas, una por día: cuántos turnos libres tiene y dos barritas con cuánto de eso es a la mañana (antes de las 13) y a la tarde. Los días sin atención se ven rayados, con el motivo si hay ancho.
- Al elegir una hoja (arranca en el primer día con lugar) aparecen todos sus horarios libres, separados en mañana y tarde, cada uno con puntitos de cuántos perros más entran (con capacidad mayor a 5, el número). En verde, los de 2 lugares o más. Tocar uno abre "Nuevo turno" con fecha, hora y duración cargadas.
- "Turnos libres" es una cuenta que se puede agendar de verdad (`roomLeft`): turnos uno detrás de otro desde el primer horario libre, sumando los lugares que quedan en cada uno. No es el máximo teórico.
- Se quitaron a propósito el % de ocupación, la vista "Hoy" hora por hora y quién del personal está libre: el panel responde dónde entra un turno, no cuánto trabajo hay. "Cuánto trabajo hay hoy" no vuelve como panel aparte.
- Los roles que no crean turnos ven los horarios sin botones.

### Para resolver

Lista todos los pendientes en filas de la misma altura, sea cual sea el tipo: ícono del tipo, título y una línea con día, hora y cliente (o el motivo, si quedó fuera del horario), la acción principal, con la variante de botón del sistema que corresponde a lo que hace ("Completar" primaria, "Asignar" secundaria, "Cambiar fecha" neutral, "Cancelar turno" de peligro), y "⋯" con las demás ("Editar turno", "Cancelar turno"). Arriba se filtra por tipo, con cuántos hay de cada uno. Muestra 5 filas y "Ver los N" despliega el resto. Al resolver un pendiente, su fila desaparece. "Asignar" abre la lista del personal en un desplegable, sin agrandar la fila.

| Pendiente                     | Cuándo                                                                                    | Acción                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Sin cerrar                    | Agendado de un día anterior (hasta 28 días atrás)                                         | Completar (ADMIN) o Cancelar turno                          |
| Sin empleado asignado         | Agendado de los próximos 7 días sin personal. **Solo para el ADMIN**                      | Elegir a quién asignar; muestra quién está libre a esa hora |
| Fuera del horario de atención | Agendado futuro (hasta 31 días) que cayó en un día cerrado, fuera de hora o en un bloqueo | Cambiar fecha (abre la edición) o Cancelar turno            |

- Orden: lo que queda de hoy, después los días anteriores sin cerrar (del más viejo) y después los días que vienen.
- Un turno aparece una sola vez: "fuera del horario" gana sobre "sin empleado".
- Los turnos de hoy que ya empezaron no se marcan.
- Asignar personal desde acá también es simulado (`assignEmployees`).
- "Para resolver" no se muestra a los roles que no pueden escribir. Si no hay nada, dice "Todo al día".

## Detalle de un turno

- Tocar un turno de "Próximos turnos" abre un modal con día, entrada y salida, mascota con raza y dueño, servicios y precio. Usa los datos ya cargados; no hace otro pedido del turno.
- La raza no viene en el resumen del turno: se busca con `GET /api/pets/{id}` al abrir el detalle, con la misma clave que usa el detalle de mascota.
- El botón de recordatorio sigue deshabilitado hasta que exista un endpoint.

## Problemas conocidos

- **"Ganancia del mes" suma la ganancia real de turnos más las ventas de ejemplo fijas**, en cualquier mes. El total mezcla datos reales con inventados.
- Los paneles del día se calculan con la hora del dispositivo y no se actualizan solos con el paso del tiempo: la marca de "Ahora" y los lugares libres cambian al recargar o al volver a pedir los datos.
- Para RECEPTIONIST y los demás roles, el personal libre no se muestra porque `GET /api/employees` es solo ADMIN.
