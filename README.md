# Campus Event Hub

Campus Event Hub is a lightweight platform for managing, discovering, and registering for campus events. It provides separate dashboards and flows for students and organisers and uses Supabase for authentication and the primary database.

## Key Features

- Student event discovery and registration (free & paid)
- Organizer event creation and participant management
- Role-based profiles (`profiles`, `student_profiles`, `organiser_profiles`)
- Server-side maintained registration counts (`events.current_registrations`)
- RLS-aware design for Supabase (row-level security on registrations)

## Tech Stack

- Frontend: React (Vite)
- Backend / Database: Supabase (Postgres)
- Payments: Razorpay (checkout script loaded on-demand)

## Repository Layout

- `frontend/` — React app (Vite) containing pages, components, and Supabase client
	- `src/pages/` — views like `studentDashboard.jsx`, `organiserDashboard.jsx`, `studentform.jsx`
	- `supabaseClient.js` — Supabase client initialization
- `backend/` — SQL migrations and schema definitions
	- `schema.sql` — canonical DB schema, triggers, and backfill scripts
- `README.md` — this file
- `package.json` — workspace-level scripts and metadata

See the source files for implementation details.

## Quick Start (Local)

Prerequisites:
- Node.js (16+)
- A Supabase project (or local Postgres) with API keys

1. Clone the repository

```bash
git clone https://your-repo-url.git
cd Campus-Event-Hub
```

2. Configure Supabase

- Create a Supabase project and copy the `SUPABASE_URL` and `SUPABASE_ANON_KEY` (and `SUPABASE_SERVICE_KEY` if needed for server-side tasks).
- Run the SQL in [backend/schema.sql](backend/schema.sql) in the Supabase SQL editor to create tables, triggers, and initial constraints.

3. Install dependencies

```bash
# frontend
cd frontend
npm install

# (optional) backend tasks are SQL-based; no Node backend provided in this repo
```

4. Run the frontend

```bash
cd frontend
npm run dev
```

5. Add environment variables

- Create a `.env.local` or similar for the frontend and set at minimum:

```
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

6. Open the app

Visit `http://localhost:5173` (or the port Vite reports) to view the app.

## Database Notes

- The canonical schema is at [backend/schema.sql](backend/schema.sql). Key points:
	- `profiles` is the base table linking to Supabase `auth.users`.
	- `student_profiles` and `organiser_profiles` store role-specific data.
	- `events.current_registrations` is maintained by DB triggers to provide a single authoritative count (avoids RLS/aggregation inconsistencies).
	- Triggers include safeguards against underflow and capacity checks.

## Profile & Registration Flow

- Students must complete a `student_profiles` row (onboarding form) before accessing the student dashboard — that gating occurs in the frontend (see `studentDashboard.jsx`).
- Registration blocking is enforced by deadline and capacity checks in the frontend and by database triggers for final consistency.

## Payments

- Paid events use Razorpay via a client-side checkout script loaded only when needed (`loadRazorpayScript()` in `studentDashboard.jsx`).

## Useful Files

- [frontend/src/pages/studentform.jsx](frontend/src/pages/studentform.jsx) — student onboarding form and validation
- [frontend/src/pages/studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx) — event listing, registration actions
- [backend/schema.sql](backend/schema.sql) — DB schema, triggers, and migration steps

## Contributing

- Follow existing code style in `frontend/` for React components.
- If you change DB schema, update `backend/schema.sql` and include a safe migration (backfill, DO $$ checks for constraints).

## Next Steps / Recommendations

- Consider moving critical profile completeness enforcement to the registration path as a defensive check (server-side), not only dashboard gating.
- Add a simple CI step to run linting for the frontend and verify SQL formatting.

## License

See `LICENSE` for details.

---
If you want, I can also add a short developer checklist (env vars, common queries, and testing steps). Reply if you'd like that added.