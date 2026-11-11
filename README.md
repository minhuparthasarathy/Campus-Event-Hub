# Campus Event Hub

A full-stack campus event management platform that simplifies event discovery, registration, and participant management for students and event organizers.

Campus Event Hub provides dedicated student and organizer workflows, with Supabase powering authentication and database operations and Razorpay supporting paid event registrations.

## Overview

Managing campus events often involves scattered announcements, manual registrations, and difficulty tracking participants. Campus Event Hub brings these activities together in one platform.

Students can discover campus events and register for free or paid events, while organizers can create events and manage registrations through dedicated dashboards.

The application combines a React frontend with a PostgreSQL database managed through Supabase, using database-level safeguards to maintain registration consistency.

## Features

### Student Dashboard

- **Event Discovery:** Browse available campus events.
- **Event Registration:** Register for free and paid events.
- **Student Onboarding:** Complete a student profile before accessing the student dashboard.
- **Registration Validation:** Apply event deadlines and capacity restrictions.
- **Paid Registrations:** Integrate Razorpay checkout for paid events.

### Organizer Dashboard

- **Event Creation:** Create and manage campus events.
- **Participant Management:** View and manage event registrations.
- **Registration Tracking:** Monitor participant counts and event capacity.
- **Event Update Notifications:** Notify registered participants when event details change.

### Database and Security

- **Authentication:** Use Supabase authentication.
- **Role-Based Profiles:** Maintain separate student and organizer profile records.
- **Row-Level Security:** Apply Supabase RLS policies to protect database access.
- **Registration Integrity:** Use database triggers to maintain event registration counts.
- **Capacity Safeguards:** Validate registration limits and prevent inconsistent counts.

## Tech Stack

| Technology | Purpose |
|---|---|
| React | Component-based user interface |
| Vite | Frontend development server and build tooling |
| JavaScript / JSX | Application logic and UI components |
| Supabase | Authentication and backend services |
| PostgreSQL | Relational database |
| Razorpay | Payment checkout for paid events |
| SQL | Database schema, triggers, and constraints |

## Project Structure

```text
Campus-Event-Hub/
├── backend/
│   └── schema.sql
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── studentDashboard.jsx
│   │   │   ├── organiserDashboard.jsx
│   │   │   └── studentform.jsx
│   │   └── supabaseClient.js
│   └── ...
├── package.json
├── LICENSE
└── README.md
```

The tree highlights key files from the repository description; other frontend components and configuration files may also be present.

## Getting Started

### Prerequisites

- Node.js 16 or later, subject to the project's dependency requirements.
- npm.
- A Supabase project.
- Razorpay credentials if you intend to test paid event registration.

### 1. Clone the Repository

```bash
git clone https://github.com/minhuparthasarathy/Campus-Event-Hub.git
cd Campus-Event-Hub
```

### 2. Configure Supabase

Create a Supabase project and obtain the project URL and public/anonymous client key from its settings.

Run the SQL in `backend/schema.sql` using the Supabase SQL Editor to create the required database structures, triggers, and constraints. For an existing installation, also run `backend/final_supabase_migration.sql`, `backend/event_notifications_migration.sql`, and `backend/event_certificates_migration.sql`. The event notification migration creates the RLS-protected notification center and a database trigger that delivers event updates to active registrants. The certificate migration preserves existing `certificate_available` values while adding `certificate_provided`.

Review the schema and any existing migrations before applying them to a database containing data.

### Seed Sample Events

Create an organizer account first, then set `SUPABASE_URL` (or `VITE_SUPABASE_URL`) and `SUPABASE_SERVICE_ROLE_KEY` in your local environment. Run the standalone script from the repository root:

```bash
node scripts/seedEvents.js
```

The script inserts 26 sample events with deadlines across the next 30 days and skips titles it has already seeded. Keep the service-role key in a local environment file or shell environment; never put it in frontend code or commit it.

### 3. Install Frontend Dependencies

```bash
cd frontend
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the frontend directory and add:

```env
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

Use the public client key intended for browser applications and configure appropriate Row-Level Security policies. Never expose a Supabase service-role key in frontend code.

### 5. Start the Development Server

From the `frontend` directory, run:

```bash
npm run dev
```

Open the local URL displayed by Vite, typically `http://localhost:5173`.

Check the frontend's environment configuration and package scripts if your local setup uses different variable names or commands.

## Database Design

The database schema is maintained in `backend/schema.sql`.

| Table / Component | Purpose |
|---|---|
| `profiles` | Base profile records associated with Supabase authentication users |
| `student_profiles` | Student-specific profile information |
| `organiser_profiles` | Organizer-specific profile information |
| Events table | Stores event information and registration capacity |
| `current_registrations` | Maintains the current registration count for an event |
| Database triggers | Enforce registration consistency and related safeguards |
| `notifications` | Stores event update notifications for their intended recipients |
| RLS policies | Restrict database access according to configured authorization rules |

The database triggers help maintain authoritative registration counts and protect against inconsistent updates. Registration validation is handled in the frontend and reinforced through database-level safeguards.

## Registration Flow

1. Students sign in and complete the required profile information.
2. Students browse available campus events.
3. The application checks event deadlines and available capacity.
4. Students register for free events or proceed through Razorpay checkout for paid events.
5. Database operations maintain registration records and event counts.

**Payment security note:** A client-side Razorpay checkout alone does not establish that a payment is genuine. Production deployment should verify payments on a trusted server and use verified webhooks or equivalent server-side validation before confirming paid registrations.

## Key Implementation Highlights

- Separate workflows for students and organizers.
- Relational data modeling for role-specific profiles.
- Database triggers for consistent registration counts.
- Registration deadline and capacity validation.
- Supabase integration for authentication and data access.
- Conditional loading of the Razorpay checkout script for paid events.

## Future Improvements

- Add automated tests for registration and payment flows.
- Strengthen server-side payment verification.
- Move critical profile and registration checks into trusted backend operations where appropriate.
- Improve event search, filtering, and discovery.
- Add notifications for registration confirmations and event updates.
- Introduce CI checks for frontend quality and database migration validation.

## Team

- **Minhu Parthasarathy**
- **Kameshwar M**
- **Kamalesh K**
- **Aarthi PR**

## License

This project is licensed under the MIT License. See the `LICENSE` file for details.

---

Built to make campus event discovery and management simpler for students and organizers.
