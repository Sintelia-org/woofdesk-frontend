---
fuentes:
  - src/features/appointments/appointments-page.tsx
  - src/features/appointments/appointment-calendar.tsx
  - src/features/appointments/calendar.ts
  - src/components/modals/appointments.tsx
  - src/components/date.tsx
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentController.java
  - backend:src/main/java/com/peluqueria/turnos/appointment/AppointmentService.java
  - backend:src/main/java/com/peluqueria/turnos/organization/Organization.java
backend_ref: c434710
verificado: 2026-11-27
---

# Fechas, zonas horarias y calendario

## Un turno es solo una hora de inicio

- El backend guarda únicamente el instante de inicio. **No hay duración, hora de fin ni peluquero asignado.**
- En el calendario, el alto de un bloque **no** representa la duración. No lo sugieras en textos ni en el diseño.
- La "Salida" de las tarjetas del Resumen sale de una duración de ejemplo fija (ver `docs/dominios/resumen.md`).

## Dos zonas horarias

- **Filtros de la API** (`from`/`to` en `AAAA-MM-DD`): se interpretan en la zona de la **organización** (por defecto `America/Argentina/Buenos_Aires`). Son inclusivos y abarcan como máximo **62 días**. Si no, 422.
- **Lo que se muestra y se edita** usa la zona del **dispositivo**, con una aclaración visible.
- Al guardar se manda un instante absoluto con zona: `new Date(local).toISOString()`.
- Las respuestas traen `datetime` con el offset de la organización (por ejemplo `-03:00`). `createdAt` y `updatedAt` vienen en UTC.
- `/me` no trae la zona de la organización. Solo la expone `GET /api/organization`, que hoy usa únicamente el onboarding. No la adivines.

## Rangos de consulta

- **Calendario y Resumen:** el rango se amplía **2 días** de cada lado y después se filtra por fecha local del dispositivo. Así se cubre la diferencia de zonas. Un mes visible con margen ocupa como máximo 46 días.
- **Tarjetas de Turnos y Agenda:** usan el rango "Desde/Hasta" del usuario, sin margen. Por defecto va de hoy al fin de mes. El frontend lo valida: hasta 62 días.
- La API no tiene búsqueda por texto en turnos. El buscador de la pantalla filtra lo ya cargado.

## Arrastrar en el calendario

- En la vista mensual, soltar en otro día conserva la hora local (hora, minutos y segundos).
- En semana o día, soltar ajusta a la media hora del casillero (HH:00 o HH:30).
- Si la hora no existe en la zona del dispositivo (cambio de horario), se rechaza con un aviso.
- Crear desde una celda vacía precarga esa fecha a las 09:00, o la hora del casillero.

## Fechas sin hora

- Las fechas `AAAA-MM-DD` se convierten a `Date` al mediodía (`T12:00:00`) para que un cambio de horario a medianoche no las corra de día.

## Problemas conocidos

- **La Agenda agrupa por la fecha del offset de la organización** (`item.datetime.slice(0, 10)`), pero muestra la hora del dispositivo. Si las zonas difieren, una tarjeta puede quedar bajo el día equivocado. El calendario agrupa bien, por fecha local.
- Soltar un turno de las 10:15 en su mismo casillero "10:00" lo reprograma a las 10:00.
- `Object.groupBy` necesita navegadores con soporte ES2024.
