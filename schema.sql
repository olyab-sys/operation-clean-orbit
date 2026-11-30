-- Operation: Clean Orbit — Supabase schema and access policies
-- Run this whole file in Supabase Dashboard > SQL Editor > New query.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'viewer' check (role in ('admin', 'viewer')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'viewer')
  on conflict (id) do update set email = excluded.email;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create table if not exists public.mission_state (
  id smallint primary key default 1 check (id = 1),
  total_users integer not null default 10000 check (total_users >= 1),
  processed_users integer not null default 0
    check (processed_users >= 0 and processed_users <= total_users),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id),
  updated_by_email text
);

insert into public.mission_state (id, total_users, processed_users)
values (1, 10000, 0)
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.mission_state enable row level security;

create or replace function public.is_mission_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

revoke all on function public.is_mission_admin() from public;
grant execute on function public.is_mission_admin() to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using (id = auth.uid());

drop policy if exists "Signed-in crew can read mission" on public.mission_state;
create policy "Signed-in crew can read mission"
  on public.mission_state for select
  to authenticated
  using (true);

drop policy if exists "Admins can update mission" on public.mission_state;
create policy "Admins can update mission"
  on public.mission_state for update
  to authenticated
  using (public.is_mission_admin())
  with check (public.is_mission_admin());

grant select on public.profiles to authenticated;
grant select on public.mission_state to authenticated;
grant update on public.mission_state to authenticated;

-- After inviting your own account in Supabase Auth, replace the email below
-- with your exact work email and run this statement to make yourself admin:
-- update public.profiles set role = 'admin' where lower(email) = lower('you@company.com');

-- To add more team members:
-- 1. Invite them in Supabase Dashboard > Authentication > Users.
-- 2. Their profile is automatically created as role='viewer'.
-- 3. Do not grant them admin unless they should be able to change mission data.
