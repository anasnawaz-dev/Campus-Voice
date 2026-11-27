# CampusVoice

**CampusVoice** is a mobile-first full-stack web application where college students can raise campus issues, upvote problems affecting them, discuss updates, and track resolution progress transparently while university administrators manage and resolve submissions from a dedicated dashboard.

## Tech Stack

- **Frontend:** React 18, Vite, Tailwind CSS, React Router, Lucide Icons
- **Backend / Database / Auth / Storage:** Supabase (PostgreSQL, Row-Level Security, Supabase Auth, Supabase Storage)

## Features

### Student Features
- **College Email Auth:** Sign up and sign in with institutional email validation (`.edu`, `.ac.*`, or configurable via `VITE_ALLOWED_EMAIL_DOMAINS`).
- **Submit Issues:** Title, category (`Hostel`, `Mess`, `Library`, `WiFi/Internet`, `Classroom`, `Faculty`, `Transport`, `Sports`, `Other`), detailed description, optional photo upload (stored in Supabase Storage `issue-images`), and a **Submit anonymously** toggle.
- **Database-Enforced Anonymity:** Public feed and comment views (`issues_feed` & `issue_comments_feed`) mask the author's identity from other students when `is_anonymous` is enabled.
- **Public Campus Feed:** Live search, category filter pills, status filter, and sorting by **Latest** or **Most Upvoted**.
- **Me Too Upvotes:** One vote per user per issue enforced at the database level via `PRIMARY KEY (issue_id, user_id)` with atomic trigger-maintained counts.
- **Comments & Official Updates:** Threaded discussion on each issue with automatic `"Official Admin"` badges on administrator responses.
- **My Issues Page:** Track personal submissions (including anonymous ones), view personal stats, and withdraw `Submitted` issues.

### Admin Features
- **Dashboard Stats:** Total issues, pending issues (with Submitted / Under Review / In Progress breakdown), resolved issues, resolution rate, and top categories breakdown.
- **Issue Management:** Search, filter, sort, update statuses (`Submitted`, `Under Review`, `In Progress`, `Resolved`), publish official admin notes, and delete spam/invalid issues.

---

## Setup Guide

### 1. Create a Supabase Project
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase dashboard and run the entire contents of [`supabase/schema.sql`](./supabase/schema.sql).
   - This creates `profiles`, `issues`, `issue_upvotes`, `issue_comments`, the anonymity-safe `issues_feed` & `issue_comments_feed` views, triggers, RLS policies, and the `issue-images` storage bucket.

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your Supabase Project URL and Anon Key (**Project Settings → API**):

```env
VITE_SUPABASE_URL=https://your-project-id.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
VITE_ALLOWED_EMAIL_DOMAINS=
```

> **Note:** If `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are not configured yet, CampusVoice launches in **Local Demo Mode** (backed by `localStorage`) so you can preview both Student and Admin workflows immediately.

### 3. Install & Run Locally

```bash
npm install
npm run dev
```

### 4. Promote an Admin User
After signing up an account via the app, promote that user to `admin` in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@yourcollege.edu';
```
