# Appointments

Domain docs: `docs/dominios/turnos/` (prices, states, dates, schedule). Read the relevant one before changing this area.

- Duration, end time (`endsAt`), assigned staff (`employees`), the `CANCELLED` state and its reason come from the API. Writes send `durationMinutes` and `employeeIds`; cancelling, restoring and assigning have their own endpoints.
- Block height in the week/day calendar is the appointment's duration; overlapping appointments share the column in lanes.
- The backend decides whether a time is available (opening hours, closures, blocks, dogs at the same time) and answers 409 with a `detail` shown as is. `checkSlot` is only the live hint in the form and the dashboard's reading: never use it to block a save. Cancelled appointments do not take a place.
- With `configured: false` the schedule is a suggestion: hours, weekly days off and capacity do not apply, closures and blocks do. `daySchedule` returns `hours: null`.
- `GET /api/schedule/exceptions` without `from` starts today: views that can show past days must send their range.
- Staff pickers use `GET /api/employees/options` (every role). Someone deactivated but already assigned stays listed as "Inactivo" and can be kept or removed.
- The pet's last visit comes from its paginated history (`getLastVisit`), completed only, without a date limit.
- `PUT /api/appointments/{id}` replaces the record: always send the full object, including `paymentMethod`, `info`, `durationMinutes`, `employeeIds`, every discount/surcharge with its `id`, and `version`. An omitted `paymentMethod`/`info` is cleared by the backend.
- Keep `keyName: "formKey"` on the adjustment field arrays so React Hook Form does not overwrite adjustment `id`s.
- API date filters (`from`/`to`) are organization-timezone days, inclusive, max 62 days. Calendar and dashboard queries pad ±2 days and then filter by device-local date; display and editing use the device timezone and send ISO instants.
- There is no text search in the API: the screen filters loaded records.
- Only SCHEDULED appointments can be edited, cancelled or deleted; complete/reopen/delete are ADMIN only, cancel and assigning staff are ADMIN and RECEPTIONIST. "Volver a agendar" calls `reopen` for a completed appointment and `restore` for a cancelled one.
- Every appointment mutation invalidates the whole `["appointments", orgId]` prefix.
