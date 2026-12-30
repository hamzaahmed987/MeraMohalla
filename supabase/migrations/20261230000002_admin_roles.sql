-- MeraMohalla: Admin Panel roles
-- Adds admin + councilor roles and per-councilor area assignment.
-- Run this once in the Supabase SQL Editor (after the initial schema).
-- Safe to re-run.

-- 1. New profile columns: councilor's assigned area + display name
alter table public.profiles
  add column if not exists area text,
  add column if not exists display_name text;

-- 2. Expand the role check: citizen | councilor | authority | admin
-- (drop whatever the existing role check constraint is called)
do $$
declare
  constraint_name text;
begin
  select con.conname into constraint_name
  from pg_constraint con
  join pg_class rel on rel.oid = con.conrelid
  join pg_namespace nsp on nsp.oid = rel.relnamespace
  where nsp.nspname = 'public'
    and rel.relname = 'profiles'
    and con.contype = 'c'
    and pg_get_constraintdef(con.oid) ilike '%role%';

  if constraint_name is not null then
    execute format(
      'alter table public.profiles drop constraint %I',
      constraint_name
    );
  end if;
end $$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('citizen', 'councilor', 'authority', 'admin'));

-- 3. Fast lookup of councilors by area
create index if not exists profiles_role_area_idx
  on public.profiles (role, area);

-- 4. Make YOURSELF the first admin (run once, with your real email).
--    First create a normal account on the website with this email,
--    then uncomment and run:
--
-- update public.profiles
-- set role = 'admin', display_name = 'Hamza Ahmed'
-- where id = (select id from auth.users where email = 'YOUR-EMAIL@example.com');
--
-- After that, assign everyone else from the Admin Panel itself:
-- /admin -> Team & Area Assignments (councilor + area, officer + department).
-- Manual examples if ever needed:
--
-- update public.profiles
-- set role = 'councilor', area = 'Gulshan-e-Iqbal'
-- where id = (select id from auth.users where email = 'councilor@example.com');
--
-- update public.profiles
-- set role = 'authority', department = 'roads'
-- where id = (select id from auth.users where email = 'officer@example.com');
