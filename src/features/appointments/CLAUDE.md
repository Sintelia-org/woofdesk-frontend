# Appointments

Domain docs: `docs/dominios/turnos/` (prices, states, dates). Read the relevant one before changing this area.

- An appointment is only a start instant. There is no duration, end time or assigned groomer; never imply one (block height in the calendar is not duration).
- `PUT /api/appointments/{id}` replaces the record: always send the full object, including `paymentMethod`, `info`, every discount/surcharge with its `id`, and `version`. An omitted `paymentMethod`/`info` is cleared by the backend.
- Keep `keyName: "formKey"` on the adjustment field arrays so React Hook Form does not overwrite adjustment `id`s.
- API date filters (`from`/`to`) are organization-timezone days, inclusive, max 62 days. Calendar and dashboard queries pad ±2 days and then filter by device-local date; display and editing use the device timezone and send ISO instants.
- There is no text search in the API: the screen filters loaded records.
- Only SCHEDULED appointments can be edited or deleted; complete/reopen/delete are ADMIN only. There is no "cancelled" state.
- Every appointment mutation invalidates the whole `["appointments", orgId]` prefix.
