# Campus Event Hub - Backend Configuration

This directory contains version-controlled configurations and scripts for the **Campus Event Hub** serverless backend.

## Architecture Overview

The backend is built using **Supabase** (Backend-as-a-Service) and **Razorpay** (Payment gateway).
* **Database**: PostgreSQL hosted by Supabase.
* **Authentication**: Supabase Auth (Signups, Logins, Role Session validations).
* **Storage**: Supabase Storage Buckets for public files (e.g. event banners).
* **API**: Auto-generated REST APIs exposed by Supabase based on your PostgreSQL tables.
* **Security**: Row-Level Security (RLS) policies configured directly on database tables.

---

## Getting Started

### 1. Deploy Database Schema
To set up your database tables, foreign keys, check constraints, and Row-Level Security (RLS) policies:
1. Open the [schema.sql](file:///c:/Users/asus/Desktop/summer%20party%20-%20Copy%20(2)/Campus-Event-Hub/backend/schema.sql) file.
2. Copy the entire SQL script contents.
3. Log into your **Supabase Dashboard** -> Select your Project.
4. Click on **SQL Editor** in the left sidebar.
5. Create a **New Query**, paste the code, and click **Run**.

### 2. Configure Storage Bucket
1. In the Supabase Dashboard, navigate to **Storage**.
2. Click **New Bucket**.
3. Name it `event-banners`.
4. Toggle the switch to make it **Public** (required so students can retrieve and view banner images on their dashboard).

### 3. Deploy Edge Functions (Future Enhancements)
If you require custom serverless logic (e.g., verifying Razorpay payments securely on the server side instead of directly in the client checkout callback), you can initialize the Supabase CLI in this folder and deploy serverless functions:
```bash
# Initialize Supabase CLI
supabase init

# Create a new function
supabase functions new create-razorpay-order

# Deploy to cloud
supabase functions deploy create-razorpay-order
```
