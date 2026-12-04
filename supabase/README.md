# Supabase Backend Setup Guide

1. Create a new project at [Supabase](https://supabase.com).
2. Open the **SQL Editor** in your Supabase Dashboard and run `supabase/migrations/001_initial_schema.sql`.
3. Under **Authentication -> Providers -> Email**, keep Email enabled (and optionally configure your redirect URL, e.g., `http://localhost:5173/auth/callback`).
4. Copy `.env.example` to `.env` in the project root and set:
   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   ```
5. Never expose your `service_role` key in frontend code! All authorization is enforced via PostgreSQL Row Level Security (RLS).
6. To verify a mentor profile in production, run an admin SQL query:
   ```sql
   update public.mentor_profiles
   set verification_status = 'verified'
   where user_id = '<mentor-user-uuid>';
   ```
