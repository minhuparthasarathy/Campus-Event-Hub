# Campus Event Hub - Complete Architecture Analysis

**Analysis Date:** June 15, 2026  
**Status:** Read-only analysis - No code modifications  
**Project:** Campus Event Hub (React + Supabase)

---

## Table of Contents
1. [Project Overview](#project-overview)
2. [Folder Structure Analysis](#folder-structure-analysis)
3. [Technology Stack](#technology-stack)
4. [Component & File Inventory](#component--file-inventory)
5. [Dependency Map](#dependency-map)
6. [Authentication Flow](#authentication-flow)
7. [Event Management Flow](#event-management-flow)
8. [Database Schema & Architecture](#database-schema--architecture)
9. [Module-Wise Report](#module-wise-report)
10. [Code Quality Issues](#code-quality-issues)
11. [Missing Implementations](#missing-implementations)
12. [Potential Bugs & Risks](#potential-bugs--risks)

---

## Project Overview

**Campus Event Hub** is a full-stack web application designed to facilitate event discovery and registration for campus students and organizers.

### Key Features
- **User Roles:** Student and Organiser (2-tier system)
- **Event Management:** Create, edit, delete, view events
- **Registration System:** Free and paid event registration
- **Payment Processing:** Razorpay integration for paid events
- **User Profiles:** Role-specific detailed profiles with social handles
- **Dashboard:** Role-specific dashboards with statistics
- **CSV Export:** Export participant lists for organizers

### Project Scope
- **Frontend:** React 19.2 + React Router 7.15 + Vite
- **Backend:** Supabase (PostgreSQL + Auth + Storage)
- **Payment Gateway:** Razorpay
- **Deployment:** Not specified (Vite build ready)

---

## Folder Structure Analysis

```
Campus-Event-Hub/
├── LICENSE
├── README.md
├── package.json (root - npm workspace runner)
│
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── eslint.config.js
│   ├── index.html
│   ├── public/
│   │   └── (static assets)
│   └── src/
│       ├── main.jsx (entry point)
│       ├── App.jsx (main router)
│       ├── index.css (global styles)
│       ├── App.css (app-level styles)
│       ├── supabaseClient.js (Supabase initialization)
│       │
│       ├── components/
│       │   └── navbar.jsx (navigation component)
│       │
│       ├── pages/ (15 pages)
│       │   ├── home.jsx
│       │   ├── login.jsx
│       │   ├── signup.jsx
│       │   ├── forgot-password.jsx
│       │   ├── resetPassword.jsx
│       │   ├── studentform.jsx
│       │   ├── organiserform.jsx
│       │   ├── profile.jsx
│       │   ├── editProfile.jsx
│       │   ├── createEvent.jsx
│       │   ├── editEvent.jsx
│       │   ├── studentDashboard.jsx
│       │   ├── organiserDashboard.jsx
│       │   ├── eventDetailsforstudent.jsx
│       │   ├── eventDetailsfororganiser.jsx
│       │   └── notFound.jsx
│       │
│       └── assets/
│           ├── hero.png
│           ├── react.svg
│           └── vite.svg
│
└── backend/
    ├── README.md
    └── schema.sql (PostgreSQL schema with RLS policies)
```

### Observations
- ✅ **Clean separation:** Frontend (React) and Backend (Supabase) clearly separated
- ✅ **Organized pages:** All pages grouped in dedicated folder
- ⚠️ **Missing utilities:** No utility functions, helpers, or custom hooks directories
- ⚠️ **Missing services:** No dedicated API service layer (all queries scattered in components)
- ⚠️ **Missing contexts:** No React Context for global state management (auth, user, theme)
- ⚠️ **No constants file:** Magic values and constants hardcoded throughout

---

## Technology Stack

### Frontend Dependencies
| Package | Version | Purpose |
|---------|---------|---------|
| React | 19.2.6 | UI library |
| React Router DOM | 7.15.0 | Client-side routing |
| Supabase JS | 2.108.1 | Database + Auth client |
| Vite | 8.0.12 | Build tool & dev server |

### Dev Dependencies
| Package | Version | Purpose |
|---------|---------|---------|
| ESLint | 10.3.0 | Code linting |
| ESLint React Hooks | 7.1.1 | React hooks rules |

### External Services
| Service | Usage |
|---------|-------|
| **Supabase** | PostgreSQL database, Authentication, Storage (event-banners) |
| **Razorpay** | Payment processing for paid events |
| **Email** | Password reset via Supabase Auth |

### Environment Variables Required
```
VITE_SUPABASE_URL          # Supabase project URL
VITE_SUPABASE_ANON_KEY     # Supabase public anon key
VITE_RAZORPAY_KEY_ID       # Razorpay test/live key
```

---

## Component & File Inventory

### Entry Point & Configuration
| File | Purpose | Status |
|------|---------|--------|
| `main.jsx` | React 19 entry point with BrowserRouter | ✅ Complete |
| `App.jsx` | Route definitions for 17 routes | ✅ Complete |
| `supabaseClient.js` | Supabase client initialization | ✅ Complete |

### Components
| File | Type | Purpose | Status |
|------|------|---------|--------|
| `navbar.jsx` | Navigation | Links to all major routes | ✅ Complete |

**Analysis:** Only 1 component exists. All UI is built directly in pages.

### Pages (15 Total)

#### Authentication Flow Pages
| File | Purpose | Status | Notes |
|------|---------|--------|-------|
| `home.jsx` | Landing page | ✅ Complete | Simple with Login/Signup buttons |
| `login.jsx` | User login | ✅ Complete | Email validation, role-based redirect |
| `signup.jsx` | User registration | ✅ Complete | Role selection, password confirmation |
| `forgot-password.jsx` | Password reset request | ✅ Complete | Email validation, Supabase reset link |
| `resetPassword.jsx` | Password reset form | ✅ Complete | Updates auth.users.password |

#### Profile & Onboarding Pages
| File | Purpose | Status | Notes |
|------|---------|--------|-------|
| `studentform.jsx` | Student profile onboarding | ✅ Complete | Comprehensive form (18 fields) |
| `organiserform.jsx` | Organiser profile onboarding | ✅ Complete | Form (12 fields) |
| `profile.jsx` | View profile | ✅ Complete | Displays user & role-specific data |
| `editProfile.jsx` | Edit profile | ✅ Complete | Supports both student & organiser updates |

#### Dashboard Pages
| File | Purpose | Status | Notes |
|------|---------|--------|-------|
| `studentDashboard.jsx` | Student main interface | ✅ Complete | Lists events, registrations, search, filter |
| `organiserDashboard.jsx` | Organiser main interface | ✅ Complete | Event stats, participant management, CSV export |

#### Event Management Pages
| File | Purpose | Status | Notes |
|------|---------|--------|-------|
| `createEvent.jsx` | Create new event | ✅ Complete | 18 fields, image compression, banner upload |
| `editEvent.jsx` | Edit existing event | ✅ Complete | Updates all event fields |
| `eventDetailsforstudent.jsx` | Student event view | ⚠️ Incomplete | Hardcoded data, not fetching from DB |
| `eventDetailsfororganiser.jsx` | Organiser event view | ✅ Complete | Fetches via query params, shows stats |

#### Utility Pages
| File | Purpose | Status | Notes |
|------|---------|--------|-------|
| `notFound.jsx` | 404 page | ✅ Complete | Fallback for undefined routes |

### Styling
| File | Purpose |
|------|---------|
| `index.css` | Global styles |
| `App.css` | Component-level styles |

**Analysis:** Only 2 CSS files for entire app. No component-scoped CSS, no CSS modules, no styled-components.

---

## Dependency Map

```mermaid
graph TD
    A["Home Page"] -->|links to| B["Login"]
    A -->|links to| C["Signup"]
    
    B -->|on success| D["Student/Organiser Dashboard"]
    C -->|role selected| E["Student Form"] & F["Organiser Form"]
    E -->|on submit| D
    F -->|on submit| G["Organiser Dashboard"]
    
    D -->|clicks profile| H["Profile Page"]
    G -->|clicks profile| H
    H -->|edits| I["Edit Profile"]
    
    G -->|creates event| J["Create Event"]
    J -->|on submit| K["Event Stored in DB"]
    K -->|viewable in| G
    G -->|clicks event| L["Event Details Organiser"]
    L -->|edit| M["Edit Event"]
    L -->|delete| N["Delete Event"]
    
    D -->|searches/browses| O["Event Listing"]
    O -->|clicks register| P["Registration Handler"]
    P -->|free event| Q["Insert in registrations table"]
    P -->|paid event| R["Razorpay Checkout"]
    R -->|payment success| Q
    
    D -->|clicks view details| S["Event Details Student"]
    
    B -->|forgot password| T["Forgot Password"]
    T -->|email link| U["Reset Password"]
    U -->|on submit| V["Auth Password Updated"]
    V -->|redirect to| B
    
    supabaseClient["supabaseClient.js"] -->|used by all pages|D & B & C & G & E & F & H & I & J & M & O & P
```

### Data Flow
```
Frontend Pages
    ↓
Supabase Client (supabaseClient.js)
    ↓
Supabase REST API
    ↓
PostgreSQL Tables:
- profiles
- student_profiles
- organiser_profiles
- events
- registrations
    ↓
RLS Policies (enforce security)
```

### External Service Dependencies
```
Razorpay Payment Gateway
    ↓
studentDashboard.jsx (paid event registration)
    ↓
Payment success handler
    ↓
Insert registration record
```

---

## Authentication Flow

### 1. User Registration (Signup) Flow

```
Signup Page
├─ User enters: name, email, password, role
├─ Email validation (must end with @citchennai.net, @gmail.com, @email.com)
├─ Password match validation
│
└─ On Submit:
   ├─ supabase.auth.signUp()
   │  └─ Creates auth.users record
   │  └─ Triggers: handle_new_user() trigger function (PostgreSQL)
   │     └─ Auto-creates profiles table entry with role
   │
   ├─ Redirect to: StudentForm OR OrganiserForm (based on role)
   │
   └─ In StudentForm/OrganiserForm:
      ├─ Complete detailed profile information
      ├─ Upsert into profiles table
      ├─ Upsert into student_profiles OR organiser_profiles
      └─ Redirect to Dashboard

Key Implementation: supabase/backend/schema.sql
- PostgreSQL Trigger: on_auth_user_created
- Trigger Function: handle_new_user()
```

**File References:**
- [signup.jsx](frontend/src/pages/signup.jsx) - Registration UI
- [studentform.jsx](frontend/src/pages/studentform.jsx) - Student onboarding
- [organiserform.jsx](frontend/src/pages/organiserform.jsx) - Organiser onboarding
- [schema.sql](backend/schema.sql) - Trigger definition (lines 150-170)

### 2. User Login Flow

```
Login Page
├─ User enters: email, password
├─ Email validation
│
└─ On Submit:
   ├─ supabase.auth.signInWithPassword()
   │  └─ Authenticates against auth.users
   │  └─ Returns session token
   │
   ├─ Fetch user role from profiles table
   │  └─ SELECT role FROM profiles WHERE id = user.id
   │
   ├─ Role-based redirect:
   │  ├─ student → /studentDashboard
   │  └─ organiser → /organiserDashboard
   │
   └─ Session stored in browser localStorage (by Supabase client)

Session Validation:
- Used in: createEvent.jsx, editEvent.jsx
- Method: supabase.auth.getUser() on component mount
- Invalid session → redirect to /login
```

**File References:**
- [login.jsx](frontend/src/pages/login.jsx) - Login UI
- [createEvent.jsx](frontend/src/pages/createEvent.jsx#L37) - Session check example
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L25) - Session check with fallback

### 3. Session Management

```
Session Storage: Browser localStorage (Supabase handles automatically)

Session Validation Pattern:
1. useEffect hook on page load
2. Call supabase.auth.getUser()
3. If user exists → use user.id
4. If user is null → redirect to /login

Protected Routes:
- studentDashboard.jsx (checks role = 'student')
- organiserDashboard.jsx (checks role = 'organiser')
- createEvent.jsx (checks role = 'organiser')
- editEvent.jsx (implied - organiser only)
- profile.jsx (any authenticated user)

⚠️ NOTE: No protected route middleware exists
- All route protections are manual in each page
- User can access URL directly, then gets redirected
- No route guard wrapper component
```

**File References:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L25-L47) - Session check pattern
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L19-L49) - Session check with profile verification

### 4. Password Recovery Flow

```
Forgot Password
├─ User enters email
├─ Email validation
│
└─ On Submit:
   ├─ supabase.auth.resetPasswordForEmail()
   │  └─ Sends reset link to user's email
   │  └─ Link contains recovery token
   │  └─ Redirects to: window.location.origin + '/resetPassword'
   │
   ├─ User clicks email link
   ├─ Lands on /resetPassword page
   │
   └─ Reset Password Page:
      ├─ User enters: new password, confirm password
      ├─ Validation: passwords match, min 6 characters
      │
      └─ On Submit:
         ├─ supabase.auth.updateUser({ password: newPassword })
         │  └─ Updates auth.users.encrypted_password
         │
         ├─ Success message
         └─ Redirect to /login

Email Flow:
- Supabase sends transactional email
- Email contains magic link with token
- Token valid for: 24 hours (Supabase default)
```

**File References:**
- [forgot-password.jsx](frontend/src/pages/forgot-password.jsx) - Password reset request
- [resetPassword.jsx](frontend/src/pages/resetPassword.jsx) - Password reset form

### 5. Logout

```
Profile Page → "Logout" Button
├─ Call: supabase.auth.signOut()
├─ Clears: localStorage (session removed)
├─ Clears: Supabase session
└─ Redirect: /login

⚠️ NOTE: No logout button in navbar
- Logout only available from profile page
- Creates user friction when wanting to logout
```

**File References:**
- [profile.jsx](frontend/src/pages/profile.jsx#L62) - Logout implementation
- [navbar.jsx](frontend/src/components/navbar.jsx) - No logout link

### Authentication Database Triggers

```sql
-- Trigger: on_auth_user_created
-- Event: AFTER INSERT on auth.users
-- Function: handle_new_user()

Behavior:
1. New user signs up via Supabase Auth
2. auth.users INSERT triggers PostgreSQL function
3. Function reads: id, email, raw_user_meta_data (name, role)
4. Auto-creates: profiles row with id, name, email, role
5. ON CONFLICT: Do nothing (idempotent)

Meta Data Passed from Frontend:
- name: User's full name
- role: 'student' or 'organiser'

Profile Creation Code:
INSERT INTO public.profiles (id, name, email, role)
VALUES (new.id, name, email, role)
ON CONFLICT (id) DO NOTHING;
```

**File References:**
- [signup.jsx](frontend/src/pages/signup.jsx#L48-L52) - Passes meta data to signUp
- [schema.sql](backend/schema.sql#L147-L157) - Trigger function definition

---

## Event Management Flow

### 1. Event Creation Flow

```
Organiser Dashboard
├─ Click: "Create an Event" button
└─ Navigate to: /createEvent

Create Event Page
├─ Verify organiser role (check profiles.role = 'organiser')
├─ If role != organiser → redirect to /login
│
├─ Form Fields (18 total):
│  ├─ Event Details: title, description, category, organiser_name, clubs
│  ├─ Date & Time: date, start_time, end_time, registration_deadline
│  ├─ Event Info: mode (online/offline/hybrid), venue, max_participants
│  ├─ Contact: email, phone
│  ├─ Media: banner (image file)
│  ├─ Type & Price: type (free/paid), price (if paid)
│  └─ Other: certificate_available, event_url
│
├─ Image Processing (if banner uploaded):
│  ├─ Compress image: max width 800px
│  ├─ Convert to: .webp format
│  ├─ Quality: 75%
│  ├─ Upload to: supabase storage 'event-banners' bucket
│  └─ Get public URL for storage
│
└─ On Form Submit:
   ├─ Validation: all required fields
   ├─ Email validation: @citchennai.net, @gmail.com, @email.com
   ├─ Time validation: end_time > start_time
   │
   ├─ Database Insert:
   │  └─ INSERT INTO events (
   │     id, title, description, category, organiser_id, organiser_name,
   │     clubs, date, start_time, end_time, mode, venue, max_participants,
   │     registration_deadline, contact_email, contact_phone, banner_url,
   │     type, price, certificate_available, created_at
   │     ) VALUES (...)
   │
   ├─ Success: Alert message
   └─ Redirect: /organiserDashboard

RLS Policy Enforcement:
- INSERT: Only auth.uid in profiles WHERE role = 'organiser'
- Organiser_id: Auto-set to current user.id
```

**File References:**
- [createEvent.jsx](frontend/src/pages/createEvent.jsx) - Event creation UI & logic
- [schema.sql](backend/schema.sql#L34-L60) - events table definition

### 2. Event Editing Flow

```
Organiser Dashboard
├─ Click event: "View Details" button
└─ Navigate to: /eventDetailsfororganiser?id={eventId}

Event Details Page (Organiser)
├─ Load event from DB: SELECT * FROM events WHERE id = ?
├─ Display: event info, registration stats, buttons
├─ Buttons: "Delete Event", "Edit Event", "Back"
│
└─ Click "Edit Event" button
   └─ Navigate to: /editEvent?id={eventId}

Edit Event Page
├─ Fetch event data: SELECT * FROM events WHERE id = ?
├─ Load data into form fields
├─ Map text values back to select options (category, mode, type)
├─ DateTime handling: convert ISO string to datetime-local format
│
├─ User modifies fields
│
└─ On Form Submit:
   ├─ Validation: same as createEvent
   ├─ Image handling:
   │  ├─ If new image: compress, convert, upload
   │  ├─ If no new image: use existing banner_url
   │
   ├─ Database Update:
   │  └─ UPDATE events SET (...) WHERE id = ?
   │
   ├─ RLS Policy Check:
   │  └─ Only organiser_id = auth.uid() can update
   │
   ├─ Success: Alert message
   └─ Redirect: /eventDetailsfororganiser?id={eventId}

Editable Fields:
- All 18 fields from creation can be edited
- organiser_id: Cannot be changed (set at creation)
- created_at: Immutable (auto set)
```

**File References:**
- [editEvent.jsx](frontend/src/pages/editEvent.jsx) - Event editing UI & logic
- [eventDetailsfororganiser.jsx](frontend/src/pages/eventDetailsfororganiser.jsx#L74) - Edit button handler

### 3. Event Deletion Flow

```
Event Details Page (Organiser)
├─ Display event information
├─ Show: registration count, seats left
│
└─ Click "Delete Event" button
   ├─ Confirmation dialog: "Are you sure? This action cannot be undone."
   │
   └─ On Confirmation:
      ├─ Database Delete:
      │  └─ DELETE FROM events WHERE id = ?
      │
      ├─ Cascade Delete (via schema):
      │  └─ CASCADE: removes all registrations for this event
      │
      ├─ RLS Policy Check:
      │  └─ Only organiser_id = auth.uid() can delete
      │
      ├─ Success: Alert message
      └─ Redirect: /organiserDashboard

Database Cascade:
- registrations table has: FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE
- When event deleted → all student registrations deleted automatically
```

**File References:**
- [eventDetailsfororganiser.jsx](frontend/src/pages/eventDetailsfororganiser.jsx#L48) - Delete handler

### 4. Event Listing & Discovery

```
Student Dashboard
├─ On page load:
│  ├─ Fetch all events: SELECT * FROM events ORDER BY date ASC
│  ├─ Fetch user registrations: 
│  │  └─ SELECT * FROM registrations WHERE student_id = ?
│  ├─ Extract registered event IDs
│  └─ Filter out already-registered events
│
├─ Display sections:
│  ├─ Search bar (search by title or category)
│  ├─ Stats: Events Registered, Available Events
│  ├─ "Explore Events" section: displays unregistered events
│  └─ "Registered Events" section: displays registered events
│
├─ Event Cards display:
│  ├─ Title, Banner image, Description
│  ├─ Entry type: Free or Paid (Rs. X)
│  ├─ Buttons: "Register now!", "View Details"
│
└─ Search/Filter Logic:
   └─ Filter events where:
      - title.toLowerCase().includes(search.toLowerCase()) OR
      - category.toLowerCase().includes(search.toLowerCase())
      - AND NOT in registered_event_ids

Organiser Dashboard
├─ On page load:
│  ├─ Fetch organiser's events:
│  │  └─ SELECT * FROM events WHERE organiser_id = ? ORDER BY created_at DESC
│  ├─ Calculate stats:
│  │  ├─ Total Events: count of above
│  │  ├─ Total Participants: COUNT(registrations) for these events
│  │  └─ Total Revenue: SUM(event.price) for paid event registrations
│
├─ Display sections:
│  ├─ "Create an Event" button
│  ├─ Stats card: Total Events, Participants, Revenue
│  ├─ "My Events" section: list of created events
│  │  └─ Each event card: title, banner, category, mode, type
│
└─ Event Actions:
   ├─ "View Participants" → fetch participant list with payment status
   ├─ "View Details" → navigate to event details page
```

**File References:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L43) - Event listing
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L29) - Stats calculation

### 5. Event Registration Flow

#### Free Events
```
Student Dashboard
├─ Browse events
├─ Click "Register now!" on free event
│
└─ Handler: handleRegister(event)
   ├─ Detect event.type = 'free'
   ├─ Insert registration:
   │  └─ INSERT INTO registrations (event_id, student_id, payment_status)
   │     VALUES (?, ?, 'completed')
   │
   ├─ RLS Policy Check:
   │  └─ student_id = auth.uid() AND role = 'student'
   │
   ├─ Success: Alert message
   ├─ Refresh registrations list
   └─ Event moves to "Registered Events" section
```

#### Paid Events
```
Student Dashboard
├─ Browse events
├─ Click "Register now!" on paid event
│
└─ Handler: handleRegister(event)
   ├─ Detect event.type = 'paid'
   ├─ Load Razorpay script: https://checkout.razorpay.com/v1/checkout.js
   │
   ├─ Create Razorpay options:
   │  ├─ key: VITE_RAZORPAY_KEY_ID
   │  ├─ amount: event.price * 100 (in paise)
   │  ├─ currency: "INR"
   │  ├─ name: "Campus Event Hub"
   │  ├─ description: "Register for {event.title}"
   │  ├─ prefill: { name: student_name, email: student_email }
   │
   ├─ Open Razorpay checkout modal
   │
   └─ On Payment Success:
      ├─ Response includes: razorpay_payment_id
      ├─ Insert registration:
      │  └─ INSERT INTO registrations 
      │     (event_id, student_id, payment_id, payment_status)
      │     VALUES (?, ?, payment_id, 'completed')
      │
      ├─ Success: Alert with payment ID
      └─ Refresh registrations list

Razorpay Integration:
- Test/Live keys from environment variable
- Client-side payment handling
- ⚠️ No server-side verification (security gap)
```

**File References:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L75-L126) - Registration handler

### 6. Registration Withdrawal

```
Student Dashboard - "Registered Events" Section
├─ Display user's registered events
├─ Click "Withdraw" button
│
└─ Handler: handleWithdraw(eventId)
   ├─ Confirmation: "Are you sure?"
   │
   ├─ On Confirmation:
   │  ├─ Delete from registrations:
   │  │  └─ DELETE FROM registrations 
   │     WHERE event_id = ? AND student_id = ?
   │
   │  ├─ RLS Policy Check:
   │  │  └─ student_id = auth.uid()
   │
   │  ├─ Success: Alert message
   │  └─ Refresh registrations list
   │
   └─ Event moves back to "Explore Events" section

Note: No refund handling for paid events
- Payment marked as 'completed' but not reversed
- Organiser must handle refunds externally
```

**File References:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L127-L140) - Withdrawal handler

### 7. Participant Management (Organiser)

```
Organiser Dashboard
├─ Click "View Participants" on event card
│
└─ Handler: handleViewParticipants(event)
   ├─ Fetch detailed participant information:
   │  └─ SELECT payment_status, payment_id, 
   │     profiles(name, email, phone, student_profiles(...))
   │     FROM registrations WHERE event_id = ?
   │
   ├─ Transform data: flatten nested relationships
   ├─ Display participant table: name, email, phone, dept, year, reg_no, payment, payment_id
   │
   ├─ Button: "Download CSV List"
   │  ├─ Generate CSV with headers
   │  ├─ Format: "Name","Email","Phone","Department","Year","Reg No","Payment","Payment ID"
   │  ├─ Create data URL: "data:text/csv;charset=utf-8,..."
   │  ├─ Trigger download: participant_list_{eventTitle}.csv
   │  └─ Clean up: remove temporary DOM elements
   │
   └─ Button: "Close Participant List"
      └─ Clear view, return to event list

CSV Download Logic:
- Client-side generation (no server call)
- CSV content type
- Filename with event title
```

**File References:**
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L65-L115) - Participant fetch & CSV download

### 8. Event Deadline Handling

```
Current Implementation:
- registration_deadline stored in events table (timestamptz)
- Displayed to organizer (not prominently)
- No automatic enforcement

⚠️ MISSING FEATURES:
- No frontend deadline countdown
- No automatic registration closure at deadline
- No warning to students about approaching deadline
- No background job to enforce deadline
- Students can register even after deadline passed
  (no CHECK constraint in database)

Recommendation:
- Add deadline comparison in studentDashboard registration handler
- Add visual deadline warning on event cards
- Add backend trigger to auto-close registrations
```

---

## Database Schema & Architecture

### Table: `profiles`
**Purpose:** User identity and basic information (linked to Supabase Auth)

```sql
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users ON DELETE CASCADE,
  role text NOT NULL CHECK (role in ('student', 'organiser')),
  name text NOT NULL,
  email text NOT NULL,
  phone text,
  created_at timestamptz DEFAULT now()
);
```

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `id` | uuid | PK, FK → auth.users | User's auth ID |
| `role` | text | NOT NULL, CHECK | 'student' or 'organiser' |
| `name` | text | NOT NULL | User's full name |
| `email` | text | NOT NULL | User's email |
| `phone` | text | NULL | Phone number |
| `created_at` | timestamptz | DEFAULT now() | Account creation time |

**RLS Policies:**
- SELECT: Public read (anyone can read any profile)
- INSERT: auth.uid() = id (users insert their own)
- UPDATE: auth.uid() = id (users update their own)

---

### Table: `student_profiles`
**Purpose:** Student-specific details (1:1 relationship with profiles)

```sql
CREATE TABLE public.student_profiles (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  dob date,
  gender text,
  department text,
  year text,
  register_number text UNIQUE,
  skills text,
  linkedin_url text,
  github_url text,
  portfolio_url text
);
```

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `profile_id` | uuid | PK, FK → profiles | Reference to student's profile |
| `dob` | date | NULL | Date of birth |
| `gender` | text | NULL | Male/Female/Others |
| `department` | text | NULL | CSE/ECE/AIDS/AIML/IT/CSBS/BME |
| `year` | text | NULL | I/II/III/IV |
| `register_number` | text | UNIQUE, NULL | Student ID |
| `skills` | text | NULL | Comma-separated skills |
| `linkedin_url` | text | NULL | LinkedIn profile link |
| `github_url` | text | NULL | GitHub profile link |
| `portfolio_url` | text | NULL | Portfolio website link |

**RLS Policies:**
- SELECT: Public read
- All: auth.uid() = profile_id (students manage their own)

---

### Table: `organiser_profiles`
**Purpose:** Organiser-specific details (1:1 relationship with profiles)

```sql
CREATE TABLE public.organiser_profiles (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  organization_name text NOT NULL,
  experience integer,
  organiser_number text UNIQUE
);
```

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `profile_id` | uuid | PK, FK → profiles | Reference to organiser's profile |
| `organization_name` | text | NOT NULL | Club/Organisation name |
| `experience` | integer | NULL | Years of experience |
| `organiser_number` | text | UNIQUE, NULL | Organiser ID |

**RLS Policies:**
- SELECT: Public read
- All: auth.uid() = profile_id (organisers manage their own)

---

### Table: `events`
**Purpose:** Event information and metadata

```sql
CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL,
  category text NOT NULL,
  organiser_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  organiser_name text NOT NULL,
  clubs text,
  date date NOT NULL,
  start_time time NOT NULL,
  end_time time NOT NULL,
  mode text NOT NULL CHECK (mode in ('online', 'offline', 'hybrid')),
  venue text NOT NULL,
  max_participants integer NOT NULL,
  registration_deadline timestamptz NOT NULL,
  contact_email text NOT NULL,
  contact_phone text NOT NULL,
  banner_url text,
  type text NOT NULL CHECK (type in ('free', 'paid')),
  price numeric DEFAULT 0.0,
  certificate_available boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
```

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `id` | uuid | PK, DEFAULT uuid | Unique event identifier |
| `title` | text | NOT NULL | Event name |
| `description` | text | NOT NULL | Event description |
| `category` | text | NOT NULL | Event category |
| `organiser_id` | uuid | FK → profiles | Event creator |
| `organiser_name` | text | NOT NULL | Organization name (denormalized) |
| `clubs` | text | NULL | Associated clubs |
| `date` | date | NOT NULL | Event date |
| `start_time` | time | NOT NULL | Event start time |
| `end_time` | time | NOT NULL | Event end time |
| `mode` | text | NOT NULL, CHECK | 'online'/'offline'/'hybrid' |
| `venue` | text | NOT NULL | Event location |
| `max_participants` | integer | NOT NULL | Capacity limit |
| `registration_deadline` | timestamptz | NOT NULL | Registration cutoff |
| `contact_email` | text | NOT NULL | Organiser email |
| `contact_phone` | text | NOT NULL | Organiser phone |
| `banner_url` | text | NULL | Event banner image URL |
| `type` | text | NOT NULL, CHECK | 'free' or 'paid' |
| `price` | numeric | DEFAULT 0.0 | Event price in rupees |
| `certificate_available` | boolean | DEFAULT false | Certificate offered |
| `created_at` | timestamptz | DEFAULT now() | Creation timestamp |

**RLS Policies:**
- SELECT: Public read (anyone can view events)
- INSERT: auth.uid() ∈ (organiser profiles) only
- UPDATE: organiser_id = auth.uid()
- DELETE: organiser_id = auth.uid()

**Indexes (Implicit):**
- `organiser_id` (for filtering user's events)
- `date` (for sorting/filtering)

---

### Table: `registrations`
**Purpose:** Student event registrations and payment tracking

```sql
CREATE TABLE public.registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid REFERENCES public.events(id) ON DELETE CASCADE,
  student_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  payment_id text,
  payment_status text CHECK (payment_status in ('pending', 'completed', 'failed')),
  registered_at timestamptz DEFAULT now(),
  CONSTRAINT unique_student_registration UNIQUE (event_id, student_id)
);
```

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| `id` | uuid | PK, DEFAULT uuid | Unique registration ID |
| `event_id` | uuid | FK → events(ON DELETE CASCADE) | Event reference |
| `student_id` | uuid | FK → profiles(ON DELETE CASCADE) | Student reference |
| `payment_id` | text | NULL | Razorpay payment ID |
| `payment_status` | text | CHECK | 'pending'/'completed'/'failed' |
| `registered_at` | timestamptz | DEFAULT now() | Registration time |
| **UNIQUE** | - | (event_id, student_id) | One registration per student per event |

**RLS Policies:**
- SELECT: auth.uid() = student_id OR auth.uid() = event's organiser_id
- INSERT: auth.uid() = student_id AND role = 'student'
- DELETE: auth.uid() = student_id

**Notes:**
- Cascade delete: if event deleted → registrations deleted
- Cascade delete: if student deleted → registrations deleted
- Unique constraint prevents duplicate registrations

---

### Database Relationships Diagram

```
                    auth.users (Supabase Auth)
                           ↓
                           │ (1:1 auto-created by trigger)
                           ↓
                    ┌─────────────────┐
                    │    profiles     │
                    ├─────────────────┤
                    │ id (PK, FK)     │
                    │ role            │
                    │ name, email     │
                    │ phone           │
                    └─────────────────┘
                           ↑
                    ┌──────┴──────┐
                    ↓             ↓
        ┌──────────────────┐  ┌───────────────────┐
        │ student_profiles │  │organiser_profiles │
        ├──────────────────┤  ├───────────────────┤
        │profile_id (PK)   │  │profile_id (PK)    │
        │dob, gender       │  │org_name           │
        │department, year  │  │experience         │
        │skills, socials   │  │organiser_number   │
        └──────────────────┘  └───────────────────┘
                    ↓                    ↑
                    │                    │
                    │            (organiser_id)
                    │                    │
                    ↓                    ↓
        ┌──────────────────────────────────────┐
        │           events                     │
        ├──────────────────────────────────────┤
        │ id (PK)                              │
        │ title, description, category         │
        │ organiser_id (FK) ← organiser only   │
        │ date, time, mode, venue              │
        │ type (free/paid), price              │
        │ registration_deadline                │
        │ banner_url, certificate_available    │
        └──────────────────────────────────────┘
                    ↑
                    │ (event_id)
                    │
        ┌──────────────────────────────────────┐
        │      registrations                   │
        ├──────────────────────────────────────┤
        │ id (PK)                              │
        │ event_id (FK) ← cascade delete       │
        │ student_id (FK) ← cascade delete     │
        │ payment_id, payment_status           │
        │ registered_at                        │
        │ UNIQUE (event_id, student_id)        │
        └──────────────────────────────────────┘
```

---

### Row-Level Security (RLS) Policies Summary

| Table | Operation | Policy | Effect |
|-------|-----------|--------|--------|
| profiles | SELECT | Allow all | Public read |
| profiles | INSERT | `auth.uid() = id` | Users create own profile |
| profiles | UPDATE | `auth.uid() = id` | Users update own profile |
| student_profiles | SELECT | Allow all | Public read |
| student_profiles | ALL | `auth.uid() = profile_id` | Students manage their own |
| organiser_profiles | SELECT | Allow all | Public read |
| organiser_profiles | ALL | `auth.uid() = profile_id` | Organisers manage their own |
| events | SELECT | Allow all | Public read |
| events | INSERT | `auth.uid ∈ organisers` | Only organisers create |
| events | UPDATE | `auth.uid() = organiser_id` | Only event creator edits |
| events | DELETE | `auth.uid() = organiser_id` | Only event creator deletes |
| registrations | SELECT | `student_id OR organiser_id of event` | Restricted access |
| registrations | INSERT | `auth.uid() = student_id AND is_student` | Students register |
| registrations | DELETE | `auth.uid() = student_id` | Students withdraw |

---

### Database Triggers

#### Trigger: `on_auth_user_created`
```sql
TRIGGER DEFINITION:
- Event: AFTER INSERT on auth.users
- Function: handle_new_user()
- Timing: Fire for each row
- Enabled: Yes

FUNCTION CODE:
BEGIN
  INSERT INTO public.profiles (id, name, email, role)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.email,
    COALESCE(new.raw_user_meta_data->>'role', 'student')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;

PURPOSE:
- Auto-create profiles row when user signs up
- Extract name and role from metadata
- Default role to 'student' if not provided
- Idempotent (ON CONFLICT DO NOTHING)
```

---

### Storage Buckets

#### Bucket: `event-banners`
```
Bucket Name: event-banners
Access Level: Public (required for image display)
Files: Event banner images
Format: .webp (compressed)
Path Structure: {timestamp}-{filename}.webp

Usage:
1. Frontend compresses image to 800px max width
2. Converts to WebP format (75% quality)
3. Uploads to: /event-banners/{timestamp}-{filename}.webp
4. Retrieves public URL: {supabase_url}/storage/v1/object/public/event-banners/{path}
```

---

## Module-Wise Report

### 1. Authentication Module

**Status:** ✅ **MOSTLY COMPLETE**

**Implemented:**
- ✅ User registration (signup)
- ✅ User login
- ✅ Session management (via Supabase Auth)
- ✅ Password recovery (forgot password + reset)
- ✅ Logout
- ✅ Role-based profile creation (trigger)
- ✅ Email validation
- ✅ Password confirmation

**Issues:**
- ⚠️ No protected route middleware (manual checks in each page)
- ⚠️ Hardcoded email domains (@citchennai.net, @gmail.com, @email.com)
- ⚠️ No session timeout handling
- ⚠️ No "remember me" functionality
- ⚠️ No 2FA or social auth

**Files:**
- [login.jsx](frontend/src/pages/login.jsx)
- [signup.jsx](frontend/src/pages/signup.jsx)
- [forgot-password.jsx](frontend/src/pages/forgot-password.jsx)
- [resetPassword.jsx](frontend/src/pages/resetPassword.jsx)
- [profile.jsx](frontend/src/pages/profile.jsx#L62) (logout)
- [schema.sql](backend/schema.sql#L147-L157) (trigger)

---

### 2. Profile Module

**Status:** ✅ **COMPLETE**

**Implemented:**
- ✅ Student profile creation (onboarding)
- ✅ Organiser profile creation (onboarding)
- ✅ View profile (read)
- ✅ Edit profile (update)
- ✅ Role-specific data separation
- ✅ Social handles storage (LinkedIn, GitHub, Portfolio)
- ✅ Academic details (department, year, register_number)
- ✅ Skills management

**Features:**
- Comprehensive data collection on onboarding
- Editable profile after creation
- Separate forms for student/organiser
- Validation on form submission

**Issues:**
- ⚠️ Username field in onboarding but not stored (only in form, not persisted)
- ⚠️ DOB stored but not used for age validation in profile edit
- ⚠️ Department field collected in organiser form but not used
- ⚠️ Gender field not selected in organiser form (dropdown doesn't bind)
- ⚠️ Skills field in organiser form not submitted (form doesn't capture)
- ⚠️ No profile picture upload (hardcoded image)

**Files:**
- [studentform.jsx](frontend/src/pages/studentform.jsx)
- [organiserform.jsx](frontend/src/pages/organiserform.jsx)
- [profile.jsx](frontend/src/pages/profile.jsx)
- [editProfile.jsx](frontend/src/pages/editProfile.jsx)

---

### 3. Event Module

**Status:** ✅ **MOSTLY COMPLETE**

**Implemented:**
- ✅ Create event (with image upload)
- ✅ Edit event
- ✅ Delete event
- ✅ View events (listing)
- ✅ Event details (organiser view)
- ✅ Event details (student view - partially)
- ✅ Search and filter events
- ✅ Event category management
- ✅ Mode selection (online/offline/hybrid)
- ✅ Event type (free/paid)
- ✅ Certificate option

**Features:**
- Event banner upload with compression
- WebP format conversion
- Event sorting by date
- Event capacity management
- Registration deadline tracking

**Issues:**
- ⚠️ `eventDetailsforstudent.jsx` uses hardcoded data instead of fetching from DB
- ⚠️ No deadline enforcement (students can register after deadline)
- ⚠️ No event status field (published/draft/cancelled)
- ⚠️ No event search by organiser/date range
- ⚠️ No event capacity checking during registration
- ⚠️ No duplicate event prevention
- ⚠️ Event URL field added but never used
- ⚠️ No way to view past events
- ⚠️ No event analytics or attendance tracking

**Files:**
- [createEvent.jsx](frontend/src/pages/createEvent.jsx)
- [editEvent.jsx](frontend/src/pages/editEvent.jsx)
- [eventDetailsfororganiser.jsx](frontend/src/pages/eventDetailsfororganiser.jsx)
- [eventDetailsforstudent.jsx](frontend/src/pages/eventDetailsforstudent.jsx) ❌ INCOMPLETE
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L43) (listing)
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L29) (stats)

---

### 4. Registration Module

**Status:** ✅ **MOSTLY COMPLETE**

**Implemented:**
- ✅ Free event registration
- ✅ Paid event registration (Razorpay)
- ✅ Registration withdrawal
- ✅ Registration listing (student & organiser)
- ✅ Participant management (organiser)
- ✅ Payment tracking
- ✅ Unique registration per student per event

**Features:**
- One-click registration for free events
- Razorpay checkout for paid events
- Payment status tracking
- Withdrawal confirmation dialog

**Issues:**
- ⚠️ No capacity checking (can over-register)
- ⚠️ No deadline enforcement
- ⚠️ No refund processing for withdrawals
- ⚠️ No registration confirmation email
- ⚠️ No registration ID/ticket generation
- ⚠️ Payment status always 'completed' for free events
- ⚠️ No failed payment recovery flow
- ⚠️ No bulk registration (group/team registration)
- ⚠️ No registration waitlist

**Files:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L75) (register)
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L127) (withdraw)
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L65) (participant management)

---

### 5. Payment Module

**Status:** ✅ **MOSTLY COMPLETE**

**Implemented:**
- ✅ Razorpay integration (client-side)
- ✅ Payment modal
- ✅ Payment success handler
- ✅ Payment ID storage
- ✅ Free vs. paid event handling

**Features:**
- Dynamic amount calculation
- Pre-filled student info in checkout
- Custom theme color

**Issues:**
- ⚠️ **CRITICAL:** No server-side payment verification (security gap)
  - Client directly handles payment response
  - No verification that payment was actually completed
  - Could be faked by modifying client JS
- ⚠️ No payment failure handling
- ⚠️ No payment retry mechanism
- ⚠️ No refund processing
- ⚠️ No payment history/receipt generation
- ⚠️ No partial payment support
- ⚠️ Only Razorpay supported (no other payment methods)
- ⚠️ Razorpay key stored in environment variable (could be exposed)
- ⚠️ No payment status polling/verification

**Files:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L75) (Razorpay handler)
- [.env.example](required - VITE_RAZORPAY_KEY_ID)

---

### 6. Notification/Email Module

**Status:** ⚠️ **MINIMAL**

**Implemented:**
- ✅ Password reset email (via Supabase Auth)
- ✅ Email validation

**Missing:**
- ❌ Registration confirmation email
- ❌ Event reminder emails
- ❌ Payment receipt email
- ❌ Event cancellation notification
- ❌ New event announcements
- ❌ Participant list email to organiser
- ❌ Profile update confirmation
- ❌ Certificate generation/email
- ❌ In-app notifications

**Recommendation:**
- Implement Supabase Edge Functions for transactional emails
- Use SendGrid or similar for reliable delivery
- Store notification preferences in profiles

---

### 7. Dashboard Module

**Status:** ✅ **MOSTLY COMPLETE**

#### Student Dashboard

**Features:**
- ✅ Event search and filter
- ✅ Event registration
- ✅ Registered events listing
- ✅ Event withdrawal
- ✅ Event details view
- ✅ Statistics (events registered, available)

**Issues:**
- ⚠️ No deadline warnings
- ⚠️ No QR code for event check-in
- ⚠️ No certificate download
- ⚠️ No event calendar view
- ⚠️ No wishlist/save events

#### Organiser Dashboard

**Features:**
- ✅ Create event button
- ✅ Event creation form
- ✅ Events listing
- ✅ Event statistics (total events, participants, revenue)
- ✅ Participant view
- ✅ CSV export

**Issues:**
- ⚠️ No event edit/delete from dashboard (must go through details page)
- ⚠️ No revenue breakdown by event
- ⚠️ No attendance tracking
- ⚠️ No event performance analytics
- ⚠️ No bulk email to participants
- ⚠️ No certificate generation/distribution

**Files:**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx)
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx)

---

## Code Quality Issues

### 1. Dead Code

**Identified Dead Code:**

| File | Issue | Details |
|------|-------|---------|
| `studentform.jsx` | Unused state | `setUname` state set but never sent to database |
| `organiserform.jsx` | Unused state | Gender, Department, Skills fields shown but not submitted |
| `organiserform.jsx` | Unused state | `setUname` never used |
| `createEvent.jsx` | Unused state | `setUrl` state for URL field, but URL not stored in DB |
| `editEvent.jsx` | Unused state | Removed URL field but mentions it in comments |
| `eventDetailsforstudent.jsx` | Hardcoded data | Entire page uses hardcoded event object |
| `navbar.jsx` | Navigation bloat | All routes listed (no role-based filtering) |

**Files with Issues:**
- [studentform.jsx](frontend/src/pages/studentform.jsx#L12)
- [organiserform.jsx](frontend/src/pages/organiserform.jsx#L12-L18)
- [createEvent.jsx](frontend/src/pages/createEvent.jsx#L10)

---

### 2. Duplicate Code

**High Duplication Areas:**

| Pattern | Locations | Duplication % |
|---------|-----------|---------------|
| Email validation | 8 files | Hardcoded regex repeated |
| Password visibility toggle | 5+ files | Same icon logic repeated |
| Form validation patterns | Multiple pages | No shared validation utility |
| Image compression | createEvent.jsx, editEvent.jsx | 100% duplicate |
| Session check pattern | 5 pages | Nearly identical useEffect |
| Supabase queries | Scattered across files | No service layer |

**Files with High Duplication:**
- [studentform.jsx](frontend/src/pages/studentform.jsx#L46-L68) - Email validation
- [organiserform.jsx](frontend/src/pages/organiserform.jsx#L41-L63) - Email validation
- [createEvent.jsx](frontend/src/pages/createEvent.jsx#L60-L100) - Image compression
- [editEvent.jsx](frontend/src/pages/editEvent.jsx#L140-L180) - Image compression (duplicate)

---

### 3. Missing Implementations

**Critical Missing Features:**

| Feature | Status | Impact |
|---------|--------|--------|
| Protected Route Wrapper | ❌ Not implemented | Manual checks in each page |
| API Service Layer | ❌ Not implemented | Supabase queries in components |
| Custom Hooks | ❌ Not implemented | State logic not reusable |
| Context API | ❌ Not implemented | No global auth/user state |
| Constants File | ❌ Not implemented | Magic strings throughout |
| Error Boundary | ❌ Not implemented | No graceful error handling |
| Loading States | ⚠️ Partial | Some pages lack spinners |
| Form Validation Library | ❌ Not implemented | Manual validation everywhere |
| Type Safety (TypeScript) | ❌ Not implemented | No type checking |

**Database Missing:**
| Feature | Status |
|---------|--------|
| Event deadline enforcement | ❌ No trigger or CHECK constraint |
| Capacity checking | ❌ No trigger validation |
| Automatic cascade cleanup | ⚠️ Partial (on delete works, but no cleanup jobs) |
| Payment verification trigger | ❌ No server-side verification |
| Duplicate registration prevention | ✅ UNIQUE constraint exists |

---

### 4. Potential Bugs & Security Issues

### Critical Security Issues

#### Issue 1: Client-Side Payment Verification
**Location:** [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L100-L115)

**Problem:**
```javascript
handler: async function (response) {
    // Directly trusts payment response from Razorpay
    const { error } = await supabase
        .from('registrations')
        .insert([{
            payment_id: response.razorpay_payment_id,
            payment_status: 'completed'
        }]);
}
```

**Risk:** 
- Attacker can intercept/fake payment response
- Can complete registration without actual payment
- Payment status set to 'completed' without verification

**Fix:**
- Implement server-side Supabase Edge Function
- Verify payment with Razorpay API before creating registration
- Use webhook for payment confirmation

---

#### Issue 2: No CSRF Protection
**Location:** All form pages

**Problem:**
- No CSRF tokens in forms
- GET requests used for critical actions in some places
- No SameSite cookie handling

---

#### Issue 3: Data Exposure
**Location:** [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx#L75)

**Problem:**
- Participant full details (email, phone, reg_no) sent to frontend
- Could be exposed in error logs
- CSV downloaded to user's local machine with sensitive data

---

#### Issue 4: Hardcoded Email Domains
**Location:** Multiple files (login.jsx, signup.jsx, etc.)

```javascript
if(!cleanEmail.endsWith("@citchennai.net") && 
   !cleanEmail.endsWith("@gmail.com") && 
   !cleanEmail.endsWith("@email.com")){
    alert('Enter a valid email/gmail');
}
```

**Issue:**
- Hardcoded in 8+ locations
- Difficult to change
- No configuration management
- Blocks legitimate users with other domains

---

### Functional Bugs

#### Bug 1: Event Details Student Page
**Location:** [eventDetailsforstudent.jsx](frontend/src/pages/eventDetailsforstudent.jsx)

**Problem:**
```javascript
const event = {
    title: "AI WORKSHOP",
    type: "Online",
    // ... hardcoded data
};
```

**Effect:**
- Shows same hardcoded event for all routes
- No actual event data fetched from database
- Register button does nothing (hardcoded navigation)
- Page is non-functional

**Fix:** Implement dynamic event loading from query parameters/URL

---

#### Bug 2: Form Field Not Binding
**Location:** [organiserform.jsx](frontend/src/pages/organiserform.jsx)

```javascript
<select required>  {/* No onChange, no value binding! */}
    <option value="">Select</option>
    <option value="1">Male</option>
</select>
```

**Effect:**
- Gender dropdown doesn't capture user selection
- Department field in form but not used
- Skills textarea exists but data not submitted

---

#### Bug 3: Image Compression Memory Leak
**Location:** [createEvent.jsx](frontend/src/pages/createEvent.jsx#L75) & [editEvent.jsx](frontend/src/pages/editEvent.jsx#L165)

```javascript
setImage(URL.createObjectURL(file));  // Creates object URL
// Never revoked with URL.revokeObjectURL(url)
```

**Effect:**
- Memory leak if user uploads multiple files
- Orphaned blob references accumulate

---

#### Bug 4: DateTime Handling Issue
**Location:** [editEvent.jsx](frontend/src/pages/editEvent.jsx#L98)

```javascript
const localDate = new Date(event.registration_deadline);
const offset = localDate.getTimezoneOffset();
const adjustedDate = new Date(localDate.getTime() - (offset * 60 * 1000));
setDeadline(adjustedDate.toISOString().slice(0, 16));
```

**Effect:**
- Complex timezone handling
- May display incorrect time depending on browser timezone
- Potential off-by-one errors

---

#### Bug 5: No Capacity Checking
**Location:** [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L75)

**Problem:**
```javascript
// No check if event is full
const { error } = await supabase
    .from('registrations')
    .insert([{...}]);
```

**Effect:**
- Can register for event even if max_participants reached
- No warning shown to students
- Database constraint not enforced

---

#### Bug 6: No Deadline Validation
**Location:** [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx#L75)

**Problem:**
- No check if registration_deadline passed
- Students can register after deadline

---

#### Bug 7: Category Mapping Issues
**Location:** [createEvent.jsx](frontend/src/pages/createEvent.jsx#L167), [editEvent.jsx](frontend/src/pages/editEvent.jsx#L264)

```javascript
category: category === "1" ? "Workshop" : category === "2" ? "Hackathon" : ...
```

**Issue:**
- No error handling if invalid category value
- Inconsistency between numeric codes and text values
- Brittle logic with nested ternaries

---

### Code Quality Issues

#### Issue 1: No Error Boundaries
- No React Error Boundary component
- Unhandled errors crash entire app
- No error logging

#### Issue 2: No Type Safety
- No TypeScript
- No prop validation
- No runtime type checking

#### Issue 3: Inconsistent Naming
- `studentform.jsx` vs `StudentForm` in imports
- `organised_id` vs `organiser_id` inconsistency in naming
- Mixed case conventions

#### Issue 4: No Loading States
- Some async operations lack loading indicators
- Users don't know if action is processing
- No disabled state during submission

#### Issue 5: Poor Component Organization
- All UI in pages (no reusable components)
- Only 1 component exists (navbar)
- No component composition patterns

#### Issue 6: Inline Styling
- All inline style objects scattered in JSX
- No CSS modules or styled-components
- No theme consistency

#### Issue 7: No Input Sanitization
- User input displayed without sanitization
- Potential XSS vulnerability in event descriptions
- No HTML escaping

---

## Missing Implementations

### High Priority

1. **Event Deadline Enforcement**
   - Add CHECK constraint: `registration_deadline > now()`
   - Frontend check before registration
   - Auto-close registrations at deadline

2. **Capacity Checking**
   - Before registration: verify capacity not exceeded
   - Add trigger to prevent over-registration
   - Show remaining seats on event cards

3. **Server-Side Payment Verification**
   - Implement Supabase Edge Function
   - Verify payment with Razorpay API
   - Only create registration if payment verified

4. **Protected Routes**
   - Create ProtectedRoute wrapper component
   - Check authentication + authorization
   - Prevent unauthenticated access

5. **API Service Layer**
   - Extract all Supabase queries into services
   - Centralize error handling
   - Reusable across components

### Medium Priority

6. **Custom Hooks**
   - `useAuth()` - authentication state
   - `useEvents()` - event listing & filtering
   - `useUser()` - user profile data
   - `useRegistrations()` - registration management

7. **Global State Management**
   - Context for authenticated user
   - Context for UI state (theme, notifications)
   - Avoid prop drilling

8. **Email Notifications**
   - Registration confirmation
   - Event reminders
   - Payment receipts
   - Certificate delivery

9. **Certificate Generation**
   - Generate PDF certificates
   - Email to students
   - Download option

10. **QR Code Check-In**
    - Generate event QR code
    - Mobile check-in scanner
    - Attendance tracking

### Low Priority

11. **Analytics Dashboard**
    - Event performance metrics
    - Student engagement
    - Revenue analytics

12. **Admin Panel**
    - User management
    - Event moderation
    - Report generation

13. **Mobile Responsive Design**
    - Responsive layout
    - Touch-friendly inputs
    - Mobile navigation

14. **Accessibility**
    - ARIA labels
    - Keyboard navigation
    - Screen reader support

15. **Internationalization**
    - Multi-language support
    - Currency support
    - Timezone handling

---

## Summary Table

### Module Status Overview

| Module | Status | Completeness | Priority |
|--------|--------|-------------|----------|
| Authentication | ✅ Complete | 90% | ✓ |
| Profile | ✅ Complete | 85% | ✓ |
| Event Management | ✅ Mostly Complete | 80% | ✓ |
| Registration | ✅ Mostly Complete | 75% | ✓ |
| Payment | ⚠️ Incomplete | 60% | 🔴 CRITICAL |
| Email/Notifications | ❌ Missing | 5% | 🟡 HIGH |
| Dashboard | ✅ Mostly Complete | 75% | ✓ |
| **Overall** | **✅ Functional** | **~72%** | — |

---

### Files by Risk Level

**🔴 CRITICAL (Security/Functionality Issues)**
- [studentDashboard.jsx](frontend/src/pages/studentDashboard.jsx) - Payment verification missing
- [eventDetailsforstudent.jsx](frontend/src/pages/eventDetailsforstudent.jsx) - Non-functional
- [organiserform.jsx](frontend/src/pages/organiserform.jsx) - Form fields not binding

**🟡 HIGH (Major Bugs/Missing Features)**
- [createEvent.jsx](frontend/src/pages/createEvent.jsx) - No capacity check
- [editEvent.jsx](frontend/src/pages/editEvent.jsx) - Timezone handling
- [organiserDashboard.jsx](frontend/src/pages/organiserDashboard.jsx) - Missing analytics

**🟢 MEDIUM (Code Quality)**
- [App.jsx](frontend/src/App.jsx) - No route protection
- [login.jsx](frontend/src/pages/login.jsx) - Hardcoded validation
- [supabaseClient.js](frontend/src/supabaseClient.js) - No error handling

**🟢 LOW (Minor Issues)**
- [profile.jsx](frontend/src/pages/profile.jsx) - UI improvements
- [navbar.jsx](frontend/src/components/navbar.jsx) - No role-based filtering

---

## Recommendations

### Immediate Actions (Week 1)
1. Implement server-side payment verification (CRITICAL)
2. Fix `eventDetailsforstudent.jsx` to fetch real data
3. Fix form binding issues in `organiserform.jsx`
4. Add capacity checking before registration

### Short Term (Week 2-3)
5. Add deadline enforcement
6. Create ProtectedRoute wrapper
7. Extract API service layer
8. Add custom hooks for state management

### Medium Term (Week 4-6)
9. Implement notification system
10. Add certificate generation
11. Create admin dashboard
12. Improve error handling

### Long Term (Ongoing)
13. Add TypeScript
14. Implement E2E testing
15. Performance optimization
16. Mobile responsive design

---

**End of Architecture Analysis Report**

Generated: June 15, 2026
Analysis Type: Complete Read-Only Assessment
Code Status: No modifications made
