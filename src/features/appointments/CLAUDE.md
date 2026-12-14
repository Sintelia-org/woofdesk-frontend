# Appointments

Domain docs: `docs/dominios/turnos/` (prices, states, dates, schedule). Read the relevant one before changing this area.

- The backend stores only the start instant. Duration, end time (`endsAt`), assigned staff (`employees`) and the `CANCELLED` state are **simulated** in localStorage by `src/features/schedule/mock-store.ts` until the backend implements `propuesta-modelo-agenda.md`. Only `requests.ts` merges them (`withSchedule`) and strips them from payloads (`toApiPayload`); components never read the mock store.
- Block height in the week/day calendar is the appointment's duration; overlapping appointments share the column in lanes.
- Every write that sets or moves a time (`saveAppointment`, `rescheduleAppointment`, `restoreAppointment`) runs `checkSlot` (opening hours, closed days, blocks, dogs at the same time) first and throws `UserFacingError`. Cancelled appointments do not take a place.
- `PUT /api/appointments/{id}` replaces the record: always send the full object, including `paymentMethod`, `info`, every discount/surcharge with its `id`, and `version`. An omitted `paymentMethod`/`info` is cleared by the backend.
- Keep `keyName: "formKey"` on the adjustment field arrays so React Hook Form does not overwrite adjustment `id`s.
- API date filters (`from`/`to`) are organization-timezone days, inclusive, max 62 days. Calendar and dashboard queries pad ±2 days and then filter by device-local date; display and editing use the device timezone and send ISO instants.
- There is no text search in the API: the screen filters loaded records.
- Only SCHEDULED appointments can be edited, cancelled or deleted; complete/reopen/delete are ADMIN only, cancel is ADMIN and RECEPTIONIST. A simulated cancellation is still SCHEDULED in the API, so `getAppointments` asks for `SCHEDULED` and filters.
- Every appointment mutation invalidates the whole `["appointments", orgId]` prefix.
