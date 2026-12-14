# Dashboard (Resumen)

Domain doc: `docs/dominios/resumen.md`.

- Sales, sales count and worked hours come from `example-data.ts`: fixed sample values chosen on purpose because the backend has no endpoints for them. Do not invent endpoints, statistics or fields to replace them.
- An upcoming appointment's exit time is its `endsAt` (simulated duration, see `src/features/appointments/CLAUDE.md`). Cancelled appointments count neither as completed nor as scheduled.
- Real metrics come only from `GET /api/appointments` for the selected month (padded ±2 days, filtered by device-local month).
- The selected day drives the month and the chart; the chart is controlled (`selectedIndex` / `onSelect`). Keep both directions in sync.
- The reminder button stays disabled until a backend endpoint exists.
