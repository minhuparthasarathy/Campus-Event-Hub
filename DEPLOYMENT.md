# Campus Event Hub — Single-Project Vercel + Supabase Deployment Guide

You only need **two services**: **Supabase** (Postgres, Auth, Storage) and **Vercel** (hosts BOTH the React frontend and `/api/*` serverless payment backend in one project).

---

## Step 1: Supabase Database, Storage & Auth SMTP

1. Ensure your Supabase project is active (not paused).
2. Open **Supabase Dashboard -> SQL Editor** and run:
   - [`backend/paid_events_migration.sql`](./backend/paid_events_migration.sql) (if upgrading an existing DB)
   - [`backend/direct_upi_migration.sql`](./backend/direct_upi_migration.sql) (enables per-event POC UPI QR payments, UTR uniqueness, POC approval triggers, and `payment-proofs` storage bucket)
   *(Or run [`backend/schema.sql`](./backend/schema.sql) for a brand-new database.)*
3. **Configure Custom SMTP (Required for reliable Signup & Password Reset emails):**
   Supabase's built-in mailer is capped at 2 emails/hour and often drops/blocks deliveries.
   - Go to **Supabase Dashboard -> Project Settings -> Authentication -> SMTP Settings** and enable **Custom SMTP**.
   - **Host:** `smtp.gmail.com` | **Port:** `465` (SSL)
   - **Username / Sender Email:** your project Gmail address (e.g. `campus.event.hub.cit@gmail.com`)
   - **Sender Name:** `Campus Event Hub`
   - **Password:** your 16-character Gmail App Password *(with spaces removed; enter directly in Supabase Dashboard — **never commit SMTP passwords to git or `.env` files**)*
   - Then check **Authentication -> Rate Limits** and confirm email send limits are higher than the default 2/hr.
4. In **Supabase -> Authentication -> URL Configuration**, set:
   - **Site URL:** `https://your-app.vercel.app` (or `http://localhost:5173` while testing locally)
   - **Redirect URLs:** add both `https://your-app.vercel.app/**` and `http://localhost:5173/**` (used by `/login` signup confirmation and `/resetPassword` recovery links).

---

## Step 2: Payment Setup (Direct UPI QR — No KYC Needed!)

By default, paid events use **Direct UPI QR + UTR Verification**:
* Organisers enter their **POC Name & UPI ID** when creating a paid event (e.g. Rs. 500/person).
* Students scan the generated `upi://pay` QR code, pay directly to the POC's UPI/bank account, and submit their **Transaction ID (UTR)**.
* Organisers verify and approve/reject the UTR in **Organiser Cockpit -> Roster & Check-ins**, unlocking the student's QR Entry Pass.
* **No Razorpay KYC or server payment secrets are required** for Direct UPI QR events! *(Razorpay keys in Step 3 are only needed if you optionally host legacy Razorpay orders).*

---

## Step 3: Deploy Everything on Vercel (Frontend + Backend Together)

1. Push your repository to GitHub.
2. In Vercel, click **Add New -> Project** and import your GitHub repo.
3. Keep **Root Directory** as `.` (the repository root) — [`vercel.json`](./vercel.json) automatically installs dependencies, builds `frontend/dist`, routes `/api/*` to the serverless functions in `api/`, and rewrites SPA routes to `index.html`.
4. Add these **Environment Variables** in Vercel Project Settings:
   - **Required (Frontend + Direct UPI QR):**
     - `VITE_SUPABASE_URL` = `https://<project>.supabase.co`
     - `VITE_SUPABASE_ANON_KEY` = your Supabase anon key
   - **Optional (only if enabling legacy `/api/payments/*` Razorpay endpoints):**
     - `SUPABASE_URL` = `https://<project>.supabase.co`
     - `SUPABASE_SERVICE_ROLE_KEY` = from Supabase **Project Settings -> API -> service_role** *(server-only; never prefix with `VITE_`)*
     - `RAZORPAY_KEY_ID` = `rzp_test_...` (or `rzp_live_...`)
     - `RAZORPAY_KEY_SECRET` = your Razorpay secret
     - `RAZORPAY_WEBHOOK_SECRET` = your webhook secret
     - `FRONTEND_ORIGIN` = `https://your-app.vercel.app`
5. Click **Deploy**.
6. Verify the serverless API is live by opening `https://your-app.vercel.app/api/health` — it should return:
   ```json
   {
     "ok": true,
     "service": "campus-event-hub-vercel-api",
     "supabaseConfigured": true,
     "razorpayConfigured": true
   }
   ```

---

## Local Development (Optional)

Run the frontend and local Express server in two terminals:
```bash
npm run server:dev
```
```bash
npm run dev
```
Or run `vercel dev` from the repository root to test the Vercel `/api/*` functions locally.
