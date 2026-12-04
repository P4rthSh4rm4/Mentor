# CodeMentor — Full-Stack Mentor–Student Platform

Modern SaaS mentorship management platform built with **React, TypeScript, Tailwind CSS, Shadcn/UI, Framer Motion, Recharts**, and **Supabase** (Auth, PostgreSQL, Row Level Security, Realtime, and Storage).

## Features

- **Landing Page**: Hero (`Your Growth. Their Guidance. One Platform.`), workflow overview, student & mentor benefits, featured mentors, platform statistics, testimonials, and FAQ.
- **Role-Separated Authentication**: Dedicated Student & Mentor signup/login portals, email verification, password reset, and role-specific onboarding setup.
- **Student Dashboard**: Overview analytics, mentor discovery with multi-criteria filters, mentorship goals & reviews, 1:1 session booking/rescheduling/cancellation, task submissions with private file uploads, real-time messaging, and profile + resume management.
- **Mentor Dashboard**: Overview metrics & cohort progress chart, student management with **private mentoring notes**, mentorship request acceptance/rejection, availability slot publishing & session scheduling, task assignment & submission grading, real-time messaging, and mentor profile + verification status.
- **Database Security**: Full PostgreSQL schema with foreign keys, indexes, role-change protection triggers, atomic request-acceptance RPC, private storage buckets (`resumes`, `submissions`, `attachments`), and Row Level Security across all tables.

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Create a Supabase project and run `supabase/migrations/001_initial_schema.sql` in the Supabase SQL Editor.
3. Copy `.env.example` to `.env` and fill in your `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
4. Start the development server:
   ```bash
   npm run dev
   ```
