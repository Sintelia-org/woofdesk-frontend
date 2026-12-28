---
fuentes:
  - src/features/appointments/appointments-page.tsx
  - src/features/appointments/appointment-calendar.tsx
  - src/features/appointments/appointment-card.tsx
  - src/features/appointments/calendar.ts
  - src/components/modals/appointments.tsx
  - src/components/date.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentController.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentService.java
  - backend:src/main/java/com/peluqueria/turnos/organization/Organization.java
backend_ref: c434710
verificado: 2026-12-28
---

# Fechas, zonas horarias y calendario

## Inicio, duración y fin

- El backend devuelve el inicio (`datetime`), la duración (`durationMinutes`) y el fin (`endsAt`) de cada turno (ver `docs/dominios/turnos/horarios-y-capacidad.md`).
- En semana y día, el alto de un bloque **es** la duración. Los turnos superpuestos se reparten el ancho de la columna.

## Dos zonas horarias

- **Filtros de la API** (`from`/`to` en `AAAA-MM-DD`): se interpretan en la zona de la **organización** (por defecto `America/Argentina/Buenos_Aires`). Son inclusivos y abarcan como máximo **62 días**. Si no, 422.
- **Lo que se muestra y se edita** usa la zona del **dispositivo**, con una aclaración visible.
- Al guardar se manda un instante absoluto con zona: `new Date(local).toISOString()`.
- Las respuestas traen `datetime` con el offset de la organización (por ejemplo `-03:00`). `createdAt` y `updatedAt` vienen en UTC.
- `/me` no trae la zona de la organización. Solo la expone `GET /api/organization`, que hoy usa únicamente el onboarding. No la adivines.

## Rangos de consulta

- **Calendario y Resumen:** el rango se amplía **2 días** de cada lado y después se filtra por fecha local del dispositivo. Así se cubre la diferencia de zonas. Un mes visible con margen ocupa como máximo 46 días.
- **Tarjetas de Turnos:** usan el rango "Desde/Hasta" del usuario, sin margen. Por defecto va de hoy al fin de mes. El frontend lo valida: hasta 62 días. Agrupan por fecha local del dispositivo (`AppointmentDays` en `appointment-card.tsx`), igual que el calendario.
- La API no tiene búsqueda por texto en turnos. El buscador de la pantalla filtra lo ya cargado.
- **Ventas del mes** (Resumen): mismo criterio, ±2 días y filtro por fecha local (`getMonthSales`).
- **Último turno de la mascota** (modal de turno): sale del historial `GET /api/pets/{id}/appointments?state=COMPLETED`, paginado y del más reciente al más viejo, sin límite de fecha (`getLastVisit`). Se saltean el turno que se edita y los futuros. Uno pasado que quedó sin cerrar no cuenta: puede no haberse hecho. Si no hay ninguno, el modal dice "Todavía no tiene turnos completados".

## Arrastrar en el calendario

- En la vista mensual, soltar en otro día conserva la hora local (hora, minutos y segundos).
- En semana o día, soltar ajusta a la media hora del casillero (HH:00 o HH:30).
- Si la hora no existe en la zona del dispositivo (cambio de horario), se rechaza con un aviso.
- Crear desde una celda vacía precarga esa fecha a la hora de apertura (09:00 si no hay horario cargado), o la hora del casillero.
- Las horas cerradas y los días sin atención se ven rayados y no ofrecen el "+". Soltar ahí un turno se rechaza con un aviso.
- Al tocar un día (número, "+N turnos más" o cabecera de la semana) se abre la vista Día con un botón "Volver al mes" o "Volver a la semana". La vista de origen vive en el estado de la pantalla, no en la URL: el "atrás" del navegador no la recupera.

## Fechas sin hora

- Las fechas `AAAA-MM-DD` se convierten a `Date` al mediodía (`T12:00:00`) para que un cambio de horario a medianoche no las corra de día.

## Problemas conocidos

- Soltar un turno de las 10:15 en su mismo casillero "10:00" lo reprograma a las 10:00.
- `Object.groupBy` necesita navegadores con soporte ES2024.
