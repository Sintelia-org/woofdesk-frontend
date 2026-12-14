---
fuentes:
  - src/features/dashboard/dashboard-page.tsx
  - src/features/dashboard/daily-income-chart.tsx
  - src/features/dashboard/example-data.ts
  - src/components/date.tsx
  - src/features/session/session.common.ts
verificado: 2026-12-11
---

# Resumen (dashboard)

## Qué es real y qué es de ejemplo

El backend no tiene endpoints de ventas, caja, reportes, horas trabajadas ni recordatorios. Se decidió mostrar datos de ejemplo fijos hasta que existan. **No inventes endpoints para estos datos.**

| Dato                                                                   | Origen                                                                                                         |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| Turnos del mes (completados y programados)                             | Real: turnos del mes elegido                                                                                   |
| Ganancia de turnos                                                     | Real: suma de `netPrice` de los completados                                                                    |
| Días con turnos                                                        | Real                                                                                                           |
| Gráfico diario (ganancia, completados, programados)                    | Real                                                                                                           |
| Ganancia por ventas y cantidad de ventas                               | **Ejemplo fijo** (`example-data.ts`)                                                                           |
| Horas trabajadas                                                       | **Ejemplo fijo**                                                                                               |
| Hora de salida de los próximos turnos (en "Ver detalles")              | `endsAt` del turno: duración **simulada** en el navegador (ver `docs/dominios/turnos/horarios-y-capacidad.md`) |
| Botón "Enviar recordatorio" (campana de cada fila y botón del detalle) | Deshabilitado ("Próximamente")                                                                                 |

Los turnos cancelados (simulados) no cuentan como completados ni como programados.

## Fecha elegida

- El selector es un día, no un mes. El mes de ese día define todos los totales y el gráfico.
- El día elegido queda marcado en el gráfico. Tocar una barra cambia la fecha del selector. El gráfico es controlado (`selectedIndex` y `onSelect`).
- Arranca en el día de hoy.

## Aviso del onboarding

- Para el ADMIN con pasos opcionales pendientes, arriba de los totales aparece "Te faltan N pasos…" con los pasos (los hechos, tachados) y "Seguir configurando", que lleva a `/[org]/onboarding`.
- Sale de `onboarding` en `/me`; no pide nada extra. Ver `docs/dominios/onboarding.md`.

## Próximos turnos

- Solo `SCHEDULED`, desde ayer hasta 30 días adelante, filtrados a los que empiezan ahora o después. Se muestran los 4 primeros.
- Cada turno es una fila de vista rápida: fecha y hora, mascota, estado, marca de mantenimiento, campana de recordatorio y "Ver detalles".
- "Ver detalles" abre un modal con día, entrada y salida, mascota con raza y dueño, servicios y precio. Usa los datos ya cargados; no hace otro pedido del turno.
- La raza no viene en el resumen del turno: se busca con `GET /api/pets/{id}`, con la misma clave que usa el detalle de mascota.
- No hay estado "confirmado": un turno solo puede estar agendado o completado (ver `docs/dominios/turnos/estados-y-acciones.md`).

## Problemas conocidos

- **"Ganancia del mes" suma la ganancia real de turnos más las ventas de ejemplo fijas**, en cualquier mes. El total mezcla datos reales con inventados.
