-- MeraMohalla: Initial Schema Migration
-- PostGIS spatial support, public/private table separation, RLS, atomic RPCs, Realtime, private Storage bucket

create extension if not exists postgis with schema extensions;

-- Enums
create type public.issue_category as enum (
  'snatching',
  'theft',
  'broken_road',
  'streetlight',
  'open_manhole',
  'garbage',
  'water_sewage',
  'other'
);

create type public.issue_status as enum (
  'pending',
  'confirmed',
  'in_progress',
  'fixed',
  'rejected'
);

-- Profiles (one per auth user, auto-created via trigger)
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null default 'citizen' check (role in ('citizen', 'authority')),
  department text
);

-- Public issues table (sanitized, safe coordinates, no PII)
create table public.issues (
  id uuid primary key default gen_random_uuid(),
  category public.issue_category not null,
  title text not null,
  summary text not null,
  urgency int not null check (urgency between 1 and 5),
  department text not null,
  status public.issue_status not null default 'pending',
  area text not null,
  lat double precision not null,
  lng double precision not null,
  location extensions.geography(point, 4326) not null,
  report_count int not null default 1 check (report_count >= 1),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

create index issues_location_idx on public.issues using gist (location);
create index issues_category_status_idx on public.issues (category, status);
create index issues_area_status_idx on public.issues (area, status);
create index issues_priority_queue_idx
  on public.issues (urgency desc, report_count desc, created_at desc)
  where status not in ('fixed', 'rejected');

-- Private reports table (exact reporter, raw text, exact location, photo path)
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  issue_id uuid references public.issues (id) on delete set null,
  raw_text text not null check (char_length(raw_text) between 10 and 1000),
  lat double precision not null,
  lng double precision not null,
  photo_path text,
  triage_state text not null default 'pending_triage'
    check (triage_state in ('pending_triage', 'triaged', 'invalid')),
  created_at timestamptz not null default now()
);

create index reports_user_created_idx on public.reports (user_id, created_at desc);
create index reports_issue_id_idx on public.reports (issue_id) where issue_id is not null;

-- Community confirmations (one per user per issue)
create table public.confirmations (
  issue_id uuid not null references public.issues (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (issue_id, user_id)
);

create index confirmations_user_id_idx on public.confirmations (user_id);

-- Issue status audit trail
create table public.status_history (
  id bigint generated always as identity primary key,
  issue_id uuid not null references public.issues (id) on delete cascade,
  status public.issue_status not null,
  note text,
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index status_history_issue_created_idx on public.status_history (issue_id, created_at asc);

-- Enable Row Level Security on every table
alter table public.profiles enable row level security;
alter table public.issues enable row level security;
alter table public.reports enable row level security;
alter table public.confirmations enable row level security;
alter table public.status_history enable row level security;

-- Explicit least-privilege table grants
revoke all on public.profiles, public.issues, public.reports, public.confirmations, public.status_history
  from anon, authenticated;

grant select on public.issues to anon, authenticated;
grant select on public.profiles, public.reports to authenticated;
grant all on public.profiles, public.issues, public.reports, public.confirmations, public.status_history
  to service_role;

-- RLS Policies (SELECT only; all writes go through server routes)
create policy "public reads issues"
  on public.issues
  for select
  to anon, authenticated
  using (true);

create policy "own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

create policy "own reports"
  on public.reports
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

-- Trigger: auto-create a citizen profile row for every new auth user (including anonymous)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role)
  values (new.id, 'citizen')
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function public.handle_new_user();

-- Spatial duplicate search within radius (default 200 m)
create or replace function public.find_nearby_issues(
  p_lat float8,
  p_lng float8,
  p_category public.issue_category,
  p_radius int default 200
)
returns setof public.issues
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select *
  from public.issues
  where category = p_category
    and status not in ('fixed', 'rejected')
    and extensions.st_dwithin(
      location,
      extensions.st_makepoint(p_lng, p_lat)::extensions.geography,
      p_radius
    )
  order by extensions.st_distance(
    location,
    extensions.st_makepoint(p_lng, p_lat)::extensions.geography
  )
  limit 5;
$$;

grant execute on function public.find_nearby_issues(float8, float8, public.issue_category, int)
  to anon, authenticated, service_role;

-- Atomic confirmation RPC (server-only via service_role)
-- Inserts confirmation, increments report_count, and sets status='confirmed' at 3 people in one transaction.
create or replace function public.confirm_issue(
  p_issue_id uuid,
  p_user_id uuid
)
returns table (
  issue_id uuid,
  status public.issue_status,
  report_count int,
  already_confirmed boolean
)
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_status public.issue_status;
  v_count int;
  v_inserted boolean := false;
begin
  select i.status, i.report_count
    into v_status, v_count
    from public.issues i
   where i.id = p_issue_id
   for update;

  if not found then
    raise exception 'Issue not found' using errcode = 'P0002';
  end if;

  if v_status in ('fixed', 'rejected') then
    raise exception 'Cannot confirm a closed issue' using errcode = 'P0001';
  end if;

  insert into public.confirmations (issue_id, user_id)
  values (p_issue_id, p_user_id)
  on conflict (issue_id, user_id) do nothing;

  get diagnostics v_inserted = row_count;

  if not v_inserted then
    return query select p_issue_id, v_status, v_count, true;
    return;
  end if;

  v_count := v_count + 1;

  if v_count >= 3 and v_status = 'pending' then
    v_status := 'confirmed';

    update public.issues
       set report_count = v_count,
           status = v_status
     where id = p_issue_id;

    insert into public.status_history (issue_id, status, note, changed_by)
    values (
      p_issue_id,
      'confirmed',
      'Confirmed by community (reached 3 reports/confirmations).',
      p_user_id
    );
  else
    update public.issues
       set report_count = v_count
     where id = p_issue_id;
  end if;

  return query select p_issue_id, v_status, v_count, false;
end;
$$;

revoke all on function public.confirm_issue(uuid, uuid) from public, anon, authenticated;
grant execute on function public.confirm_issue(uuid, uuid) to service_role;

-- Area scorecard aggregation (open count, fixed count, average fix time in hours, recent fixes)
create or replace function public.get_area_scorecard()
returns table (
  area text,
  total_count bigint,
  open_count bigint,
  fixed_count bigint,
  rejected_count bigint,
  avg_fix_hours double precision,
  fixed_last_7_days bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    i.area,
    count(*)::bigint as total_count,
    count(*) filter (where i.status not in ('fixed', 'rejected'))::bigint as open_count,
    count(*) filter (where i.status = 'fixed')::bigint as fixed_count,
    count(*) filter (where i.status = 'rejected')::bigint as rejected_count,
    round(
      (avg(extract(epoch from (i.resolved_at - i.created_at)) / 3600.0)
        filter (where i.status = 'fixed' and i.resolved_at is not null))::numeric,
      1
    )::double precision as avg_fix_hours,
    count(*) filter (
      where i.status = 'fixed'
        and i.resolved_at is not null
        and i.resolved_at >= now() - interval '7 days'
    )::bigint as fixed_last_7_days
  from public.issues i
  group by i.area
  order by open_count desc, fixed_count desc, i.area asc;
$$;

grant execute on function public.get_area_scorecard() to anon, authenticated, service_role;

-- Hotspot rule computed in SQL:
-- Open snatching/theft issue within 150 m of an open streetlight issue -> Priority: police + power
create or replace function public.get_hotspot_pairs()
returns table (
  crime_issue_id uuid,
  streetlight_issue_id uuid,
  distance_meters double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    c.id as crime_issue_id,
    s.id as streetlight_issue_id,
    round(extensions.st_distance(c.location, s.location)::numeric, 1)::double precision as distance_meters
  from public.issues c
  join public.issues s
    on s.category = 'streetlight'
   and s.status not in ('fixed', 'rejected')
   and extensions.st_dwithin(c.location, s.location, 150)
  where c.category in ('snatching', 'theft')
    and c.status not in ('fixed', 'rejected');
$$;

grant execute on function public.get_hotspot_pairs() to anon, authenticated, service_role;

-- Realtime updates for public issues table
alter publication supabase_realtime add table public.issues;

-- Private storage bucket for report photos (images only, 5 MB limit)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-photos',
  'report-photos',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
