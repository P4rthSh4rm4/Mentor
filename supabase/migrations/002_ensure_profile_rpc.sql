-- Backfill helper RPC for accounts created in auth.users before handle_new_user trigger
create or replace function public.ensure_user_profile(
  p_role text default 'student',
  p_full_name text default null
)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user auth.users%rowtype;
  v_existing_role text;
  v_role text;
  v_name text;
begin
  if auth.uid() is null then
    raise exception 'Unauthorized';
  end if;

  select role into v_existing_role from public.profiles where id = auth.uid();
  if v_existing_role is not null then
    return v_existing_role;
  end if;

  select * into v_user from auth.users where id = auth.uid();
  if not found then
    raise exception 'Auth user not found';
  end if;

  v_role := coalesce(
    nullif(v_user.raw_user_meta_data ->> 'role', ''),
    case when p_role in ('student', 'mentor') then p_role else 'student' end
  );

  if v_role not in ('student', 'mentor') then
    v_role := 'student';
  end if;

  v_name := coalesce(
    nullif(trim(v_user.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(p_full_name), ''),
    split_part(v_user.email, '@', 1)
  );

  insert into public.profiles (id, full_name, email, role)
  values (v_user.id, v_name, v_user.email, v_role)
  on conflict (id) do nothing;

  if v_role = 'student' then
    insert into public.student_profiles (user_id)
    values (v_user.id)
    on conflict (user_id) do nothing;
  else
    insert into public.mentor_profiles (user_id, verification_status)
    values (v_user.id, 'pending')
    on conflict (user_id) do nothing;
  end if;

  return v_role;
end;
$$;
