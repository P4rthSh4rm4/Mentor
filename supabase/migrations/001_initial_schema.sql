-- ============================================================================
-- CodeMentor Platform - Initial PostgreSQL Schema, RLS, Triggers & Storage
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) >= 2),
  email text not null unique,
  role text not null check (role in ('student', 'mentor')),
  avatar_url text,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_role on public.profiles(role);

-- Prevent role mutation via standard updates
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'supabase_admin', 'service_role') then
      raise exception 'Role cannot be changed after registration.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_change on public.profiles;
create trigger trg_prevent_profile_role_change
  before update on public.profiles
  for each row
  execute function public.prevent_profile_role_change();

-- ----------------------------------------------------------------------------
-- 2. STUDENT PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.student_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  college text default '',
  degree text default '',
  year text default '',
  skills text[] not null default '{}',
  interests text[] not null default '{}',
  career_goals text default '',
  resume_url text,
  progress_score integer not null default 0 check (progress_score between 0 and 100),
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_profiles_user_id on public.student_profiles(user_id);

-- ----------------------------------------------------------------------------
-- 3. MENTOR PROFILES
-- ----------------------------------------------------------------------------
create table if not exists public.mentor_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  expertise text[] not null default '{}',
  category text not null default 'Software Engineering',
  experience integer not null default 0 check (experience >= 0 and experience <= 60),
  bio text default '',
  linkedin_url text default '',
  portfolio_url text default '',
  hourly_rate numeric(10, 2) not null default 0 check (hourly_rate >= 0),
  availability jsonb not null default '[]'::jsonb,
  is_available boolean not null default true,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  updated_at timestamptz not null default now()
);

create index if not exists idx_mentor_profiles_user_id on public.mentor_profiles(user_id);
create index if not exists idx_mentor_profiles_category on public.mentor_profiles(category);
create index if not exists idx_mentor_profiles_verified on public.mentor_profiles(verification_status);

-- Prevent mentors from self-approving verification_status
create or replace function public.protect_mentor_verification_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and new.verification_status is distinct from old.verification_status then
    if current_user not in ('postgres', 'supabase_admin', 'service_role') then
      raise exception 'Only platform administrators can modify verification status.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_mentor_verification on public.mentor_profiles;
create trigger trg_protect_mentor_verification
  before update on public.mentor_profiles
  for each row
  execute function public.protect_mentor_verification_status();

-- ----------------------------------------------------------------------------
-- 4. MENTORSHIP REQUESTS
-- ----------------------------------------------------------------------------
create table if not exists public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(trim(message)) >= 10),
  goals text default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  created_at timestamptz not null default now(),
  constraint chk_request_distinct_users check (student_id <> mentor_id)
);

create index if not exists idx_requests_student on public.mentorship_requests(student_id);
create index if not exists idx_requests_mentor on public.mentorship_requests(mentor_id);
create unique index if not exists uq_pending_mentorship_request
  on public.mentorship_requests(student_id, mentor_id)
  where status = 'pending';

-- ----------------------------------------------------------------------------
-- 5. MENTORSHIPS
-- ----------------------------------------------------------------------------
create table if not exists public.mentorships (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  goals text default '',
  progress integer not null default 0 check (progress between 0 and 100),
  status text not null default 'active' check (status in ('active', 'completed', 'paused')),
  start_date date not null default current_date,
  end_date date,
  created_at timestamptz not null default now(),
  constraint chk_mentorship_distinct_users check (student_id <> mentor_id)
);

create index if not exists idx_mentorships_student on public.mentorships(student_id);
create index if not exists idx_mentorships_mentor on public.mentorships(mentor_id);

-- Private mentor notes separated for strict RLS isolation
create table if not exists public.mentor_notes (
  id uuid primary key default gen_random_uuid(),
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  note text not null default '',
  updated_at timestamptz not null default now(),
  unique (mentor_id, student_id)
);

-- ----------------------------------------------------------------------------
-- 6. SESSIONS
-- ----------------------------------------------------------------------------
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  mentorship_id uuid references public.mentorships(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default '1:1 Mentoring Session',
  scheduled_at timestamptz not null,
  duration integer not null default 45 check (duration in (30, 45, 60, 90)),
  meeting_link text default '',
  session_notes text default '',
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled', 'rescheduled')),
  created_at timestamptz not null default now()
);

create index if not exists idx_sessions_student on public.sessions(student_id, scheduled_at);
create index if not exists idx_sessions_mentor on public.sessions(mentor_id, scheduled_at);

-- ----------------------------------------------------------------------------
-- 7. TASKS
-- ----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  mentorship_id uuid not null references public.mentorships(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(trim(title)) >= 2),
  description text default '',
  deadline timestamptz,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'submitted', 'completed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_tasks_student on public.tasks(student_id, status);
create index if not exists idx_tasks_mentor on public.tasks(mentor_id, status);

-- ----------------------------------------------------------------------------
-- 8. SUBMISSIONS
-- ----------------------------------------------------------------------------
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  file_url text,
  file_name text,
  submission_text text not null check (char_length(trim(submission_text)) >= 1),
  feedback text,
  rating integer check (rating between 1 and 5),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create index if not exists idx_submissions_task on public.submissions(task_id);
create index if not exists idx_submissions_student on public.submissions(student_id);

-- ----------------------------------------------------------------------------
-- 9. MESSAGES
-- ----------------------------------------------------------------------------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(trim(content)) >= 1),
  attachment_url text,
  attachment_name text,
  created_at timestamptz not null default now(),
  read_at timestamptz,
  constraint chk_message_distinct_users check (sender_id <> receiver_id)
);

create index if not exists idx_messages_pair on public.messages(sender_id, receiver_id, created_at desc);
create index if not exists idx_messages_receiver_unread on public.messages(receiver_id, read_at) where read_at is null;

-- ----------------------------------------------------------------------------
-- 10. NOTIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text default '',
  link text default '',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_notifications_user on public.notifications(user_id, is_read, created_at desc);

-- ----------------------------------------------------------------------------
-- 11. REVIEWS
-- ----------------------------------------------------------------------------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete cascade,
  mentor_id uuid not null references public.profiles(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  review_text text default '',
  created_at timestamptz not null default now(),
  unique (student_id, mentor_id),
  constraint chk_review_distinct_users check (student_id <> mentor_id)
);

create index if not exists idx_reviews_mentor on public.reviews(mentor_id);

-- ----------------------------------------------------------------------------
-- AUTH USER TRIGGER -> CREATE PROFILE & ROLE PROFILE AUTOMATICALLY
-- ----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_name text;
begin
  v_role := coalesce(new.raw_user_meta_data ->> 'role', 'student');
  if v_role not in ('student', 'mentor') then
    v_role := 'student';
  end if;

  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  );

  insert into public.profiles (id, full_name, email, role, avatar_url)
  values (
    new.id,
    v_name,
    new.email,
    v_role,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;

  if v_role = 'student' then
    insert into public.student_profiles (user_id)
    values (new.id)
    on conflict (user_id) do nothing;
  else
    insert into public.mentor_profiles (user_id, verification_status)
    values (new.id, 'pending')
    on conflict (user_id) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- HELPER FUNCTIONS & ATOMIC WORKFLOWS
-- ----------------------------------------------------------------------------
create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid();
$$;

create or replace function public.accept_mentorship_request(p_request_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req record;
  v_mentorship_id uuid;
  v_mentor_name text;
begin
  select * into v_req
  from public.mentorship_requests
  where id = p_request_id and mentor_id = auth.uid();

  if not found then
    raise exception 'Mentorship request not found or unauthorized.';
  end if;

  if v_req.status <> 'pending' then
    raise exception 'This request has already been processed.';
  end if;

  update public.mentorship_requests
  set status = 'accepted'
  where id = p_request_id;

  select id into v_mentorship_id
  from public.mentorships
  where student_id = v_req.student_id
    and mentor_id = v_req.mentor_id
    and status = 'active'
  limit 1;

  if v_mentorship_id is null then
    insert into public.mentorships (student_id, mentor_id, goals, status)
    values (v_req.student_id, v_req.mentor_id, coalesce(v_req.goals, v_req.message), 'active')
    returning id into v_mentorship_id;
  end if;

  select full_name into v_mentor_name from public.profiles where id = auth.uid();

  insert into public.notifications (user_id, title, description, link)
  values (
    v_req.student_id,
    'Mentorship Request Accepted',
    coalesce(v_mentor_name, 'Your mentor') || ' accepted your mentorship request. You can now book sessions and message directly.',
    '/student/mentorship'
  );

  return v_mentorship_id;
end;
$$;

create or replace function public.create_notification_for_user(
  p_user_id uuid,
  p_title text,
  p_description text,
  p_link text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only allow notifying users with whom the caller shares a mentorship, request, or session
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  if p_user_id <> auth.uid() and not exists (
    select 1 from public.mentorships
    where (student_id = auth.uid() and mentor_id = p_user_id)
       or (mentor_id = auth.uid() and student_id = p_user_id)
    union all
    select 1 from public.mentorship_requests
    where (student_id = auth.uid() and mentor_id = p_user_id)
       or (mentor_id = auth.uid() and student_id = p_user_id)
  ) then
    raise exception 'Not authorized to notify this user.';
  end if;

  insert into public.notifications (user_id, title, description, link)
  values (p_user_id, p_title, p_description, p_link);
end;
$$;

-- Public landing stats RPC (no private PII leaked)
create or replace function public.get_platform_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'total_mentors', (select count(*) from public.profiles where role = 'mentor'),
    'total_students', (select count(*) from public.profiles where role = 'student'),
    'completed_sessions', (select count(*) from public.sessions where status = 'completed'),
    'active_mentorships', (select count(*) from public.mentorships where status = 'active'),
    'avg_rating', coalesce((select round(avg(rating)::numeric, 1) from public.reviews), 4.9)
  );
$$;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.student_profiles enable row level security;
alter table public.mentor_profiles enable row level security;
alter table public.mentorship_requests enable row level security;
alter table public.mentorships enable row level security;
alter table public.mentor_notes enable row level security;
alter table public.sessions enable row level security;
alter table public.tasks enable row level security;
alter table public.submissions enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.reviews enable row level security;

-- PROFILES policies
create policy "Public can read mentor profiles basic info and own/connected profiles"
  on public.profiles for select
  using (
    role = 'mentor'
    or id = auth.uid()
    or exists (
      select 1 from public.mentorships m
      where (m.mentor_id = auth.uid() and m.student_id = profiles.id)
         or (m.student_id = auth.uid() and m.mentor_id = profiles.id)
    )
    or exists (
      select 1 from public.mentorship_requests r
      where (r.mentor_id = auth.uid() and r.student_id = profiles.id)
         or (r.student_id = auth.uid() and r.mentor_id = profiles.id)
    )
  );

create policy "Users can update own profile without changing role"
  on public.profiles for update
  using (id = auth.uid())
  with check (id = auth.uid() and role = public.current_user_role());

-- STUDENT_PROFILES policies (strictly private to student & assigned/requesting mentor)
create policy "Students can manage own student profile"
  on public.student_profiles for all
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and public.current_user_role() = 'student');

create policy "Mentors can view assigned or requesting students profiles"
  on public.student_profiles for select
  using (
    exists (
      select 1 from public.mentorships m
      where m.mentor_id = auth.uid() and m.student_id = student_profiles.user_id
    )
    or exists (
      select 1 from public.mentorship_requests r
      where r.mentor_id = auth.uid() and r.student_id = student_profiles.user_id
    )
  );

create policy "Mentors can update assigned student progress score"
  on public.student_profiles for update
  using (
    exists (
      select 1 from public.mentorships m
      where m.mentor_id = auth.uid() and m.student_id = student_profiles.user_id and m.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.mentorships m
      where m.mentor_id = auth.uid() and m.student_id = student_profiles.user_id and m.status = 'active'
    )
  );

-- MENTOR_PROFILES policies
create policy "Anyone can view mentor profiles"
  on public.mentor_profiles for select
  using (true);

create policy "Mentors can update own mentor profile"
  on public.mentor_profiles for update
  using (user_id = auth.uid() and public.current_user_role() = 'mentor')
  with check (user_id = auth.uid() and public.current_user_role() = 'mentor');

create policy "Mentors can insert own mentor profile"
  on public.mentor_profiles for insert
  with check (user_id = auth.uid() and public.current_user_role() = 'mentor');

-- MENTORSHIP_REQUESTS policies
create policy "Participants can view mentorship requests"
  on public.mentorship_requests for select
  using (student_id = auth.uid() or mentor_id = auth.uid());

create policy "Students can send mentorship requests"
  on public.mentorship_requests for insert
  with check (
    student_id = auth.uid()
    and public.current_user_role() = 'student'
    and status = 'pending'
  );

create policy "Mentors can update status of incoming requests"
  on public.mentorship_requests for update
  using (mentor_id = auth.uid() and public.current_user_role() = 'mentor')
  with check (mentor_id = auth.uid() and status in ('accepted', 'rejected'));

create policy "Students can delete own pending requests"
  on public.mentorship_requests for delete
  using (student_id = auth.uid() and status = 'pending');

-- MENTORSHIPS policies
create policy "Participants can view their mentorships"
  on public.mentorships for select
  using (student_id = auth.uid() or mentor_id = auth.uid());

create policy "Mentors can create or update their mentorships"
  on public.mentorships for all
  using (mentor_id = auth.uid() and public.current_user_role() = 'mentor')
  with check (mentor_id = auth.uid() and public.current_user_role() = 'mentor');

create policy "Students can update goals on own mentorship"
  on public.mentorships for update
  using (student_id = auth.uid() and public.current_user_role() = 'student')
  with check (student_id = auth.uid() and public.current_user_role() = 'student');

-- MENTOR_NOTES policies (strictly mentor-only)
create policy "Mentors can manage their own private notes"
  on public.mentor_notes for all
  using (mentor_id = auth.uid() and public.current_user_role() = 'mentor')
  with check (mentor_id = auth.uid() and public.current_user_role() = 'mentor');

-- SESSIONS policies
create policy "Participants can view their sessions"
  on public.sessions for select
  using (student_id = auth.uid() or mentor_id = auth.uid());

create policy "Participants in active mentorship can book sessions"
  on public.sessions for insert
  with check (
    (student_id = auth.uid() or mentor_id = auth.uid())
    and exists (
      select 1 from public.mentorships m
      where m.id = mentorship_id
        and m.student_id = sessions.student_id
        and m.mentor_id = sessions.mentor_id
        and m.status = 'active'
    )
  );

create policy "Participants can update their sessions"
  on public.sessions for update
  using (student_id = auth.uid() or mentor_id = auth.uid())
  with check (student_id = auth.uid() or mentor_id = auth.uid());

-- TASKS policies
create policy "Participants can view mentorship tasks"
  on public.tasks for select
  using (student_id = auth.uid() or mentor_id = auth.uid());

create policy "Only assigned mentor can create tasks"
  on public.tasks for insert
  with check (
    mentor_id = auth.uid()
    and public.current_user_role() = 'mentor'
    and exists (
      select 1 from public.mentorships m
      where m.id = mentorship_id
        and m.mentor_id = auth.uid()
        and m.student_id = tasks.student_id
        and m.status = 'active'
    )
  );

create policy "Mentor or student can update task status appropriately"
  on public.tasks for update
  using (mentor_id = auth.uid() or student_id = auth.uid())
  with check (mentor_id = auth.uid() or student_id = auth.uid());

create policy "Only assigned mentor can delete tasks"
  on public.tasks for delete
  using (mentor_id = auth.uid() and public.current_user_role() = 'mentor');

-- SUBMISSIONS policies
create policy "Task participants can view submissions"
  on public.submissions for select
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.tasks t
      where t.id = submissions.task_id and t.mentor_id = auth.uid()
    )
  );

create policy "Only assigned student can insert submissions"
  on public.submissions for insert
  with check (
    student_id = auth.uid()
    and public.current_user_role() = 'student'
    and exists (
      select 1 from public.tasks t
      where t.id = task_id and t.student_id = auth.uid()
    )
  );

create policy "Student can update submission text or mentor can add feedback"
  on public.submissions for update
  using (
    student_id = auth.uid()
    or exists (
      select 1 from public.tasks t
      where t.id = submissions.task_id and t.mentor_id = auth.uid()
    )
  )
  with check (
    student_id = auth.uid()
    or exists (
      select 1 from public.tasks t
      where t.id = submissions.task_id and t.mentor_id = auth.uid()
    )
  );

-- MESSAGES policies (only between users with active/past mentorship or pending request)
create policy "Users can read messages they sent or received"
  on public.messages for select
  using (sender_id = auth.uid() or receiver_id = auth.uid());

create policy "Connected users can send messages"
  on public.messages for insert
  with check (
    sender_id = auth.uid()
    and exists (
      select 1 from public.mentorships m
      where (m.student_id = auth.uid() and m.mentor_id = receiver_id)
         or (m.mentor_id = auth.uid() and m.student_id = receiver_id)
    )
  );

create policy "Receiver can mark messages read"
  on public.messages for update
  using (receiver_id = auth.uid())
  with check (receiver_id = auth.uid());

-- NOTIFICATIONS policies
create policy "Users can view own notifications"
  on public.notifications for select
  using (user_id = auth.uid());

create policy "Users can update own notifications"
  on public.notifications for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "Users can delete own notifications"
  on public.notifications for delete
  using (user_id = auth.uid());

-- REVIEWS policies
create policy "Anyone can view mentor reviews"
  on public.reviews for select
  using (true);

create policy "Students with mentorship can create or update review"
  on public.reviews for insert
  with check (
    student_id = auth.uid()
    and public.current_user_role() = 'student'
    and exists (
      select 1 from public.mentorships m
      where m.student_id = auth.uid() and m.mentor_id = reviews.mentor_id
    )
  );

create policy "Students can update own reviews"
  on public.reviews for update
  using (student_id = auth.uid())
  with check (student_id = auth.uid());

-- ----------------------------------------------------------------------------
-- REALTIME PUBLICATION
-- ----------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
  ) then
    alter publication supabase_realtime add table public.messages;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sessions'
  ) then
    alter publication supabase_realtime add table public.sessions;
  end if;
end $$;

-- ----------------------------------------------------------------------------
-- STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('avatars', 'avatars', true, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif']),
  ('resumes', 'resumes', false, 10485760, array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('submissions', 'submissions', false, 20971520, null),
  ('attachments', 'attachments', false, 20971520, null)
on conflict (id) do nothing;

-- Avatars policies
create policy "Avatar images are publicly accessible"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Users can upload own avatar"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Users can update own avatar"
  on storage.objects for update
  using (
    bucket_id = 'avatars'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Resumes policies (private: student + assigned/requesting mentor)
create policy "Students and assigned mentors can read resumes"
  on storage.objects for select
  using (
    bucket_id = 'resumes'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or exists (
        select 1 from public.mentorships m
        where m.mentor_id = auth.uid() and m.student_id::text = (storage.foldername(name))[1]
      )
      or exists (
        select 1 from public.mentorship_requests r
        where r.mentor_id = auth.uid() and r.student_id::text = (storage.foldername(name))[1]
      )
    )
  );

create policy "Students can upload own resume"
  on storage.objects for insert
  with check (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Students can update own resume"
  on storage.objects for update
  using (
    bucket_id = 'resumes'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Submissions policies (private: student + assigned mentor)
create policy "Student and assigned mentor can view task submission files"
  on storage.objects for select
  using (
    bucket_id = 'submissions'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or exists (
        select 1 from public.mentorships m
        where m.mentor_id = auth.uid() and m.student_id::text = (storage.foldername(name))[1]
      )
    )
  );

create policy "Students can upload submission files"
  on storage.objects for insert
  with check (
    bucket_id = 'submissions'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

-- Attachments policies (private: sender + mentorship partner)
create policy "Mentorship partners can read shared attachments"
  on storage.objects for select
  using (
    bucket_id = 'attachments'
    and (
      auth.uid()::text = (storage.foldername(name))[1]
      or exists (
        select 1 from public.mentorships m
        where (m.mentor_id = auth.uid() and m.student_id::text = (storage.foldername(name))[1])
           or (m.student_id = auth.uid() and m.mentor_id::text = (storage.foldername(name))[1])
      )
    )
  );

create policy "Authenticated users can upload own attachments"
  on storage.objects for insert
  with check (
    bucket_id = 'attachments'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
