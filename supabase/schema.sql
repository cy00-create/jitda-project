-- Supabase foundation for a fresh, empty research workspace.
-- Flexible metadata preserves application-specific settings as workflows move
-- from the legacy API to Supabase one feature at a time.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  legacy_id text unique,
  role text not null check (role in ('teacher', 'student', 'admin')),
  is_admin boolean not null default false,
  teacher_access boolean not null default false,
  email text not null default '',
  approval_status text not null default 'approved' check (approval_status in ('pending', 'approved', 'rejected')),
  display_name text not null default '',
  school_name text not null default '',
  disabled boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists teacher_access boolean not null default false;
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists approval_status text not null default 'approved';

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  owner_id uuid not null references public.profiles(id) on delete restrict,
  name text not null,
  project_type text not null default 'course',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Roster entries are not Auth accounts: students currently enter through a
-- room code and choose their name, so many have no email address.
create table if not exists public.student_roster (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project_id uuid not null references public.projects(id) on delete cascade,
  class_id uuid not null references public.classes(id) on delete cascade,
  display_name text not null,
  student_number text not null default '',
  home_class_name text not null default '',
  disabled boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project_id uuid not null references public.projects(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  name text not null,
  topic text not null default '',
  research_type text not null default '',
  status text not null default 'approved',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Room credentials stay separate from team metadata so student-facing team
-- reads never reveal the code used to invite other students.
create table if not exists public.team_access (
  team_id uuid primary key references public.teams(id) on delete cascade,
  room_code text not null unique,
  active boolean not null default true,
  code_version integer not null default 1,
  join_count integer not null default 0,
  room_entries jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  team_id uuid not null references public.teams(id) on delete cascade,
  profile_id uuid references public.profiles(id) on delete set null,
  roster_id uuid references public.student_roster(id) on delete set null,
  display_name text not null default '',
  student_number text not null default '',
  representative boolean not null default false,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique (team_id, profile_id)
);
alter table public.team_members add column if not exists roster_id uuid references public.student_roster(id) on delete set null;
create unique index if not exists team_members_one_team_per_roster_idx on public.team_members(roster_id) where roster_id is not null;
create unique index if not exists student_roster_number_per_class_idx on public.student_roster(project_id, class_id, student_number) where student_number <> '';

-- A room-code login is verified by a server-side function and represented by
-- a short-lived anonymous Supabase Auth session bound to exactly one member.
create table if not exists public.student_room_sessions (
  auth_user_id uuid primary key references auth.users(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (auth_user_id, team_id)
);
alter table public.student_room_sessions enable row level security;
revoke all on public.student_room_sessions from anon, authenticated;

create table if not exists public.team_chat_locks (
  team_id uuid primary key references public.teams(id) on delete cascade,
  auth_user_id uuid not null references auth.users(id) on delete cascade,
  acquired_at timestamptz not null default now(),
  expires_at timestamptz not null
);
alter table public.team_chat_locks enable row level security;
revoke all on public.team_chat_locks from anon, authenticated;

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  team_id uuid not null references public.teams(id) on delete restrict,
  author_id uuid references public.profiles(id) on delete set null,
  role text not null default 'user',
  content text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.attachments (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  team_id uuid not null references public.teams(id) on delete restrict,
  project_id uuid references public.projects(id) on delete set null,
  uploaded_by uuid references public.profiles(id) on delete set null,
  storage_path text,
  filename text not null default '',
  mime_type text not null default 'application/octet-stream',
  extracted_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  owner_id uuid references public.profiles(id) on delete set null,
  project_id uuid references public.projects(id) on delete cascade,
  team_id uuid references public.teams(id) on delete cascade,
  scope text not null default 'project',
  access text not null default 'ai',
  storage_path text,
  name text not null default '',
  extracted_text text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activities (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project_id uuid references public.projects(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  team_id uuid references public.teams(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  activity_type text not null default 'activity',
  message text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.growth_drafts (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  project_id uuid references public.projects(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete restrict,
  member_id uuid references public.team_members(id) on delete set null,
  author_id uuid references public.profiles(id) on delete set null,
  status text not null default 'draft',
  content text not null default '',
  record_draft text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text not null default '',
  target_legacy_id text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Each teacher chooses their AI provider. The raw API key is stored only in
-- Supabase Vault; this table keeps a secret reference, never the key itself.
create table if not exists public.teacher_ai_settings (
  teacher_id uuid primary key references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'upstage')),
  vault_secret_id uuid not null,
  active_provider text not null check (active_provider in ('gemini', 'upstage')),
  updated_at timestamptz not null default now()
);
-- Preserve compatibility if an earlier one-key version of this table exists.
alter table public.teacher_ai_settings add column if not exists active_provider text;
create table if not exists public.teacher_ai_credentials (
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  provider text not null check (provider in ('gemini', 'upstage')),
  vault_secret_id uuid not null,
  updated_at timestamptz not null default now(),
  primary key (teacher_id, provider)
);
alter table public.teacher_ai_settings enable row level security;
alter table public.teacher_ai_credentials enable row level security;
revoke all on public.teacher_ai_settings from anon, authenticated;
revoke all on public.teacher_ai_credentials from anon, authenticated;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'teacher_ai_settings' and column_name = 'provider'
  ) then
    execute 'insert into public.teacher_ai_credentials(teacher_id, provider, vault_secret_id, updated_at)
      select teacher_id, provider, vault_secret_id, updated_at from public.teacher_ai_settings
      on conflict (teacher_id, provider) do nothing';
    execute 'update public.teacher_ai_settings set active_provider = provider where active_provider is null';
  end if;
end;
$$;
update public.teacher_ai_settings set active_provider = 'upstage' where active_provider is null;
alter table public.teacher_ai_settings alter column active_provider set not null;

create or replace function public.save_teacher_ai_credential(target_provider text, target_api_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  actor_id uuid := auth.uid();
  previous_secret uuid;
  next_secret uuid;
begin
  if actor_id is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  if target_provider not in ('gemini', 'upstage') then raise exception '지원하지 않는 AI 제공사입니다.' using errcode = '22023'; end if;
  if length(coalesce(target_api_key, '')) < 12 or length(target_api_key) > 500 then raise exception 'API 키 형식을 확인해 주세요.' using errcode = '22023'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = actor_id and p.disabled = false
      and ((p.role = 'teacher' and p.approval_status = 'approved') or (p.role = 'admin' and p.is_admin and p.teacher_access))
  ) then raise exception '승인된 교사 계정만 AI 제공사를 설정할 수 있습니다.' using errcode = '42501'; end if;

  select vault_secret_id into previous_secret from public.teacher_ai_credentials where teacher_id = actor_id and provider = target_provider for update;
  next_secret := vault.create_secret(target_api_key, 'teacher-ai-' || actor_id::text || '-' || target_provider || '-' || gen_random_uuid()::text, 'Encrypted AI provider credential');
  insert into public.teacher_ai_credentials(teacher_id, provider, vault_secret_id, updated_at)
  values (actor_id, target_provider, next_secret, now())
  on conflict (teacher_id, provider) do update set vault_secret_id = excluded.vault_secret_id, updated_at = excluded.updated_at;
  if previous_secret is not null and previous_secret <> next_secret then perform vault.delete_secret(previous_secret); end if;
  insert into public.teacher_ai_settings(teacher_id, provider, vault_secret_id, active_provider, updated_at)
  values (actor_id, target_provider, next_secret, target_provider, now())
  on conflict (teacher_id) do nothing;
  return jsonb_build_object('provider', target_provider, 'activeProvider', (select active_provider from public.teacher_ai_settings where teacher_id = actor_id), 'configured', true, 'updatedAt', now());
end;
$$;

create or replace function public.set_teacher_ai_provider(target_provider text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  actor_id uuid := auth.uid();
  configured boolean;
begin
  if actor_id is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  if target_provider not in ('gemini', 'upstage') then raise exception '지원하지 않는 AI 제공사입니다.' using errcode = '22023'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = actor_id and p.disabled = false
      and ((p.role = 'teacher' and p.approval_status = 'approved') or (p.role = 'admin' and p.is_admin and p.teacher_access))
  ) then raise exception '승인된 교사 계정만 설정을 확인할 수 있습니다.' using errcode = '42501'; end if;
  select exists(select 1 from public.teacher_ai_credentials where teacher_id = actor_id and provider = target_provider) into configured;
  if not configured then raise exception '먼저 선택한 제공사의 API 키를 등록해 주세요.' using errcode = '22023'; end if;
  insert into public.teacher_ai_settings(teacher_id, provider, vault_secret_id, active_provider, updated_at)
  select actor_id, target_provider, credentials.vault_secret_id, target_provider, now()
  from public.teacher_ai_credentials credentials
  where credentials.teacher_id = actor_id and credentials.provider = target_provider
  on conflict (teacher_id) do update set provider = excluded.provider, vault_secret_id = excluded.vault_secret_id, active_provider = excluded.active_provider, updated_at = excluded.updated_at;
  return jsonb_build_object('provider', target_provider, 'activeProvider', target_provider, 'configured', true);
end;
$$;

create or replace function public.get_teacher_ai_setting_status()
returns jsonb
language sql
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'activeProvider', (select settings.active_provider from public.teacher_ai_settings settings where settings.teacher_id = (select auth.uid())),
    'credentials', coalesce((
      select jsonb_agg(jsonb_build_object('provider', credentials.provider, 'configured', true, 'updatedAt', credentials.updated_at) order by credentials.provider)
      from public.teacher_ai_credentials credentials where credentials.teacher_id = (select auth.uid())
    ), '[]'::jsonb)
  )
  where exists (
    select 1 from public.profiles p where p.id = (select auth.uid()) and p.disabled = false
      and ((p.role = 'teacher' and p.approval_status = 'approved') or (p.role = 'admin' and p.is_admin and p.teacher_access))
  )
$$;

create or replace function public.clear_teacher_ai_credential(target_provider text)
returns jsonb
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  actor_id uuid := auth.uid();
  previous_secret uuid;
begin
  if actor_id is null then raise exception '로그인이 필요합니다.' using errcode = '28000'; end if;
  if target_provider not in ('gemini', 'upstage') then raise exception '지원하지 않는 AI 제공사입니다.' using errcode = '22023'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = actor_id and p.disabled = false
      and ((p.role = 'teacher' and p.approval_status = 'approved') or (p.role = 'admin' and p.is_admin and p.teacher_access))
  ) then raise exception '승인된 교사 계정만 AI 설정을 변경할 수 있습니다.' using errcode = '42501'; end if;
  delete from public.teacher_ai_credentials where teacher_id = actor_id and provider = target_provider returning vault_secret_id into previous_secret;
  if previous_secret is not null then perform vault.delete_secret(previous_secret); end if;
  if exists (select 1 from public.teacher_ai_settings where teacher_id = actor_id and active_provider = target_provider) then
    update public.teacher_ai_settings settings
      set provider = credentials.provider, vault_secret_id = credentials.vault_secret_id,
          active_provider = credentials.provider, updated_at = now()
      from public.teacher_ai_credentials credentials
      where settings.teacher_id = actor_id and credentials.teacher_id = actor_id and credentials.provider <> target_provider;
    if not exists (select 1 from public.teacher_ai_credentials where teacher_id = actor_id) then
      delete from public.teacher_ai_settings where teacher_id = actor_id;
    end if;
  end if;
  return jsonb_build_object('provider', target_provider, 'configured', false);
end;
$$;

create or replace function public.get_teacher_ai_credential(target_teacher_id uuid)
returns table(provider text, api_key text)
language sql
security definer
set search_path = public, vault
as $$
  select credentials.provider, secrets.decrypted_secret
  from public.teacher_ai_settings settings
  join public.teacher_ai_credentials credentials on credentials.teacher_id = settings.teacher_id and credentials.provider = settings.active_provider
  join vault.decrypted_secrets secrets on secrets.id = credentials.vault_secret_id
  join public.profiles teacher on teacher.id = settings.teacher_id
  where settings.teacher_id = target_teacher_id and teacher.disabled = false
    and ((teacher.role = 'teacher' and teacher.approval_status = 'approved') or (teacher.role = 'admin' and teacher.is_admin and teacher.teacher_access))
$$;

create or replace function public.import_admin_upstage_credential(target_teacher_id uuid, target_api_key text)
returns jsonb
language plpgsql
security definer
set search_path = public, vault
as $$
declare
  previous_secret uuid;
  next_secret uuid;
begin
  if target_api_key is null or length(target_api_key) < 12 then raise exception 'Upstage 키가 설정되어 있지 않습니다.' using errcode = '22023'; end if;
  if not exists (
    select 1 from public.profiles p where p.id = target_teacher_id and p.disabled = false
      and p.role = 'admin' and p.is_admin and p.teacher_access and p.approval_status = 'approved'
  ) then raise exception '초기 플랫폼 관리자 계정만 기존 Upstage 키를 가져올 수 있습니다.' using errcode = '42501'; end if;
  select vault_secret_id into previous_secret from public.teacher_ai_credentials where teacher_id = target_teacher_id and provider = 'upstage' for update;
  next_secret := vault.create_secret(target_api_key, 'teacher-ai-' || target_teacher_id::text || '-upstage-' || gen_random_uuid()::text, 'Imported encrypted Upstage credential');
  insert into public.teacher_ai_credentials(teacher_id, provider, vault_secret_id, updated_at)
  values (target_teacher_id, 'upstage', next_secret, now())
  on conflict (teacher_id, provider) do update set vault_secret_id = excluded.vault_secret_id, updated_at = excluded.updated_at;
  if previous_secret is not null and previous_secret <> next_secret then perform vault.delete_secret(previous_secret); end if;
  insert into public.teacher_ai_settings(teacher_id, provider, vault_secret_id, active_provider, updated_at)
  values (target_teacher_id, 'upstage', next_secret, 'upstage', now())
  on conflict (teacher_id) do update set provider = 'upstage', vault_secret_id = excluded.vault_secret_id, active_provider = 'upstage', updated_at = excluded.updated_at;
  return jsonb_build_object('provider', 'upstage', 'configured', true, 'activeProvider', 'upstage');
end;
$$;

revoke all on function public.save_teacher_ai_credential(text, text) from public, anon;
revoke all on function public.set_teacher_ai_provider(text) from public, anon;
revoke all on function public.get_teacher_ai_setting_status() from public, anon;
revoke all on function public.clear_teacher_ai_credential(text) from public, anon;
revoke all on function public.get_teacher_ai_credential(uuid) from public, anon, authenticated;
revoke all on function public.import_admin_upstage_credential(uuid, text) from public, anon, authenticated;
grant execute on function public.save_teacher_ai_credential(text, text) to authenticated;
grant execute on function public.set_teacher_ai_provider(text) to authenticated;
grant execute on function public.get_teacher_ai_setting_status() to authenticated;
grant execute on function public.clear_teacher_ai_credential(text) to authenticated;
grant execute on function public.get_teacher_ai_credential(uuid) to service_role;
grant execute on function public.import_admin_upstage_credential(uuid, text) to service_role;
drop function if exists public.save_teacher_ai_setting(text, text);
drop function if exists public.clear_teacher_ai_setting();

do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'teams') then
    alter publication supabase_realtime add table public.teams;
  end if;
end;
$$;

create or replace function public.create_student_profile_for_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, role, email, approval_status, display_name, school_name, metadata)
  values (
    new.id,
    case when new.raw_user_meta_data ->> 'signup_role' = 'teacher' then 'teacher' else 'student' end,
    coalesce(new.email, ''),
    case when new.raw_user_meta_data ->> 'signup_role' = 'teacher' then 'pending' else 'approved' end,
    coalesce(nullif(new.raw_user_meta_data ->> 'display_name', ''), split_part(new.email, '@', 1), '학생'),
    coalesce(new.raw_user_meta_data ->> 'school_name', ''),
    jsonb_build_object('signupRequestedAt', now())
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function public.create_student_profile_for_auth_user();

create index if not exists projects_owner_idx on public.projects(owner_id);
create index if not exists classes_project_idx on public.classes(project_id);
create index if not exists teams_project_class_idx on public.teams(project_id, class_id);
create index if not exists team_members_profile_idx on public.team_members(profile_id);
create index if not exists messages_team_created_idx on public.messages(team_id, created_at);
create index if not exists attachments_team_created_idx on public.attachments(team_id, created_at);
create index if not exists activities_project_created_idx on public.activities(project_id, created_at desc);
create index if not exists growth_drafts_team_idx on public.growth_drafts(team_id, updated_at desc);

create or replace function public.current_app_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select case when role = 'admin' and is_admin and teacher_access then 'teacher' else role end
  from public.profiles
  where id = (select auth.uid()) and disabled = false
    and (role in ('student', 'admin') or approval_status = 'approved')
$$;

create or replace function public.has_admin_access()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((select p.is_admin or p.role = 'admin' from public.profiles p where p.id = (select auth.uid()) and p.disabled = false), false)
$$;

create or replace function public.owns_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.projects p
    where p.id = target_project_id and p.owner_id = (select auth.uid())
  )
$$;

create or replace function public.can_access_project(target_project_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.owns_project(target_project_id)
    or public.has_admin_access()
    or exists (
      select 1 from public.teams t
      join public.team_members tm on tm.team_id = t.id
      where t.project_id = target_project_id and tm.profile_id = (select auth.uid())
    )
$$;

create or replace function public.can_access_class(target_class_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.classes c
    where c.id = target_class_id and public.can_access_project(c.project_id)
  )
  or exists (
    select 1 from public.teams t
    join public.team_members tm on tm.team_id = t.id
    where t.class_id = target_class_id and tm.profile_id = (select auth.uid())
  )
$$;

create or replace function public.is_team_member(target_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_members tm
    where tm.team_id = target_team_id and tm.profile_id = (select auth.uid())
  ) or exists (
    select 1 from public.student_room_sessions s
    where s.team_id = target_team_id
      and s.auth_user_id = (select auth.uid())
      and s.expires_at > now()
  )
$$;

create or replace function public.acquire_team_chat_slot(target_team_id uuid, target_user_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  acquired boolean := false;
begin
  if not exists (
    select 1 from public.student_room_sessions s
    where s.auth_user_id = target_user_id and s.team_id = target_team_id and s.expires_at > now()
  ) then
    return false;
  end if;
  insert into public.team_chat_locks(team_id, auth_user_id, acquired_at, expires_at)
  values (target_team_id, target_user_id, now(), now() + interval '90 seconds')
  on conflict (team_id) do update
    set auth_user_id = excluded.auth_user_id, acquired_at = excluded.acquired_at, expires_at = excluded.expires_at
    where public.team_chat_locks.expires_at < now()
  returning true into acquired;
  return coalesce(acquired, false);
end;
$$;

create or replace function public.release_team_chat_slot(target_team_id uuid, target_user_id uuid)
returns void
language sql
security definer
set search_path = public
as $$
  delete from public.team_chat_locks where team_id = target_team_id and auth_user_id = target_user_id
$$;
revoke all on function public.acquire_team_chat_slot(uuid, uuid) from public;
revoke all on function public.release_team_chat_slot(uuid, uuid) from public;
grant execute on function public.acquire_team_chat_slot(uuid, uuid) to service_role;
grant execute on function public.release_team_chat_slot(uuid, uuid) to service_role;

create or replace function public.can_access_team(target_team_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.has_admin_access()
    or public.is_team_member(target_team_id)
    or exists (
      select 1 from public.teams t
      join public.projects p on p.id = t.project_id
      where t.id = target_team_id and p.owner_id = (select auth.uid())
    )
$$;

revoke all on function public.current_app_role() from public;
revoke all on function public.has_admin_access() from public;
revoke all on function public.owns_project(uuid) from public;
revoke all on function public.can_access_project(uuid) from public;
revoke all on function public.can_access_class(uuid) from public;
revoke all on function public.is_team_member(uuid) from public;
revoke all on function public.can_access_team(uuid) from public;
grant execute on function public.current_app_role() to authenticated;
grant execute on function public.has_admin_access() to authenticated;
grant execute on function public.owns_project(uuid) to authenticated;
grant execute on function public.can_access_project(uuid) to authenticated;
grant execute on function public.can_access_class(uuid) to authenticated;
grant execute on function public.is_team_member(uuid) to authenticated;
grant execute on function public.can_access_team(uuid) to authenticated;

alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.classes enable row level security;
alter table public.student_roster enable row level security;
alter table public.teams enable row level security;
alter table public.team_access enable row level security;
alter table public.team_members enable row level security;
alter table public.messages enable row level security;
alter table public.attachments enable row level security;
alter table public.materials enable row level security;
alter table public.activities enable row level security;
alter table public.growth_drafts enable row level security;
alter table public.audit_events enable row level security;

drop policy if exists "profiles_read_self_or_admin" on public.profiles;
create policy "profiles_read_self_or_admin" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.has_admin_access());
drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles for update to authenticated
using (public.has_admin_access()) with check (public.has_admin_access());

drop policy if exists "projects_read_owner_or_admin" on public.projects;
create policy "projects_read_owner_or_admin" on public.projects for select to authenticated
using (public.can_access_project(id) or public.has_admin_access());
drop policy if exists "projects_owner_insert" on public.projects;
create policy "projects_owner_insert" on public.projects for insert to authenticated
with check (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher');
drop policy if exists "projects_owner_update" on public.projects;
create policy "projects_owner_update" on public.projects for update to authenticated
using (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher')
with check (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher');
drop policy if exists "projects_owner_delete" on public.projects;
create policy "projects_owner_delete" on public.projects for delete to authenticated
using (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher');

drop policy if exists "classes_read_project_owner" on public.classes;
create policy "classes_read_project_owner" on public.classes for select to authenticated
using (public.can_access_class(id) or public.has_admin_access());
drop policy if exists "classes_owner_insert" on public.classes;
create policy "classes_owner_insert" on public.classes for insert to authenticated
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');
drop policy if exists "classes_owner_update" on public.classes;
create policy "classes_owner_update" on public.classes for update to authenticated
using (public.owns_project(project_id) and public.current_app_role() = 'teacher')
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');

drop policy if exists "teams_read_authorized" on public.teams;
create policy "teams_read_authorized" on public.teams for select to authenticated
using (public.can_access_team(id));
drop policy if exists "teams_owner_insert" on public.teams;
create policy "teams_owner_insert" on public.teams for insert to authenticated
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');
drop policy if exists "teams_owner_update" on public.teams;
create policy "teams_owner_update" on public.teams for update to authenticated
using (public.owns_project(project_id) and public.current_app_role() = 'teacher')
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');
drop policy if exists "teams_owner_delete_empty_only" on public.teams;
create policy "teams_owner_delete_empty_only" on public.teams for delete to authenticated
using (
  public.owns_project(project_id)
  and public.current_app_role() = 'teacher'
  and not exists (select 1 from public.messages m where m.team_id = teams.id)
  and not exists (select 1 from public.attachments a where a.team_id = teams.id)
  and not exists (select 1 from public.growth_drafts g where g.team_id = teams.id)
  and not exists (select 1 from public.materials m where m.team_id = teams.id)
);

drop policy if exists "team_access_teacher_read" on public.team_access;
create policy "team_access_teacher_read" on public.team_access for select to authenticated
using (exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id)));
drop policy if exists "team_access_teacher_insert" on public.team_access;
create policy "team_access_teacher_insert" on public.team_access for insert to authenticated
with check (exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id) and public.current_app_role() = 'teacher'));
drop policy if exists "team_access_teacher_update" on public.team_access;
create policy "team_access_teacher_update" on public.team_access for update to authenticated
using (exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id) and public.current_app_role() = 'teacher'))
with check (exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id) and public.current_app_role() = 'teacher'));
drop policy if exists "team_access_teacher_delete" on public.team_access;
create policy "team_access_teacher_delete" on public.team_access for delete to authenticated
using (exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id) and public.current_app_role() = 'teacher'));

drop policy if exists "team_members_read_authorized" on public.team_members;
create policy "team_members_read_authorized" on public.team_members for select to authenticated
using (profile_id = (select auth.uid()) or public.can_access_team(team_id));
drop policy if exists "team_members_teacher_manage" on public.team_members;
create policy "team_members_teacher_manage" on public.team_members for all to authenticated
using (
  public.current_app_role() = 'teacher'
  and exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id))
)
with check (
  public.current_app_role() = 'teacher'
  and exists (select 1 from public.teams t where t.id = team_id and public.owns_project(t.project_id))
);

drop policy if exists "student_roster_teacher_read" on public.student_roster;
create policy "student_roster_teacher_read" on public.student_roster for select to authenticated
using (public.owns_project(project_id) or public.has_admin_access());
drop policy if exists "student_roster_teacher_insert" on public.student_roster;
create policy "student_roster_teacher_insert" on public.student_roster for insert to authenticated
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');
drop policy if exists "student_roster_teacher_update" on public.student_roster;
create policy "student_roster_teacher_update" on public.student_roster for update to authenticated
using (public.owns_project(project_id) and public.current_app_role() = 'teacher')
with check (public.owns_project(project_id) and public.current_app_role() = 'teacher');
drop policy if exists "student_roster_teacher_delete" on public.student_roster;
create policy "student_roster_teacher_delete" on public.student_roster for delete to authenticated
using (public.owns_project(project_id) and public.current_app_role() = 'teacher');

drop policy if exists "messages_read_authorized" on public.messages;
create policy "messages_read_authorized" on public.messages for select to authenticated using (public.can_access_team(team_id));
drop policy if exists "messages_student_insert_own_team" on public.messages;
create policy "messages_student_insert_own_team" on public.messages for insert to authenticated
with check (public.is_team_member(team_id) and author_id = (select auth.uid()) and role = 'user');
drop policy if exists "messages_teacher_insert" on public.messages;
create policy "messages_teacher_insert" on public.messages for insert to authenticated
with check ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id));
drop policy if exists "messages_teacher_update" on public.messages;
create policy "messages_teacher_update" on public.messages for update to authenticated
using ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id))
with check ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id));

drop policy if exists "attachments_read_authorized" on public.attachments;
create policy "attachments_read_authorized" on public.attachments for select to authenticated using (public.can_access_team(team_id));
drop policy if exists "attachments_team_member_insert" on public.attachments;
create policy "attachments_team_member_insert" on public.attachments for insert to authenticated
with check (public.is_team_member(team_id) and uploaded_by = (select auth.uid()));
drop policy if exists "attachments_teacher_insert" on public.attachments;
create policy "attachments_teacher_insert" on public.attachments for insert to authenticated
with check (public.current_app_role() = 'teacher' and public.can_access_team(team_id));
drop policy if exists "attachments_teacher_update" on public.attachments;
create policy "attachments_teacher_update" on public.attachments for update to authenticated
using ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id))
with check ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id));

drop policy if exists "materials_read_authorized" on public.materials;
create policy "materials_read_authorized" on public.materials for select to authenticated
using (
  (project_id is not null and public.owns_project(project_id))
  or (project_id is not null and public.can_access_project(project_id) and access = 'student')
  or (team_id is not null and public.can_access_team(team_id) and access = 'student')
  or (
    scope = 'global' and access = 'student'
    and exists (
      select 1 from public.teams t join public.projects p on p.id = t.project_id
      where p.owner_id = materials.owner_id and public.can_access_team(t.id)
    )
  )
  or public.has_admin_access()
);
drop policy if exists "materials_teacher_manage" on public.materials;
create policy "materials_teacher_manage" on public.materials for all to authenticated
using (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher')
with check (owner_id = (select auth.uid()) and public.current_app_role() = 'teacher');

drop policy if exists "activities_read_authorized" on public.activities;
create policy "activities_read_authorized" on public.activities for select to authenticated
using (
  (team_id is not null and public.can_access_team(team_id))
  or (project_id is not null and public.owns_project(project_id))
  or public.has_admin_access()
);
drop policy if exists "activities_teacher_insert" on public.activities;
create policy "activities_teacher_insert" on public.activities for insert to authenticated
with check (actor_id = (select auth.uid()) and public.current_app_role() = 'teacher');

drop policy if exists "growth_drafts_teacher_only" on public.growth_drafts;
create policy "growth_drafts_teacher_only" on public.growth_drafts for all to authenticated
using ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id))
with check ((public.current_app_role() = 'teacher' or public.has_admin_access()) and public.can_access_team(team_id));

drop policy if exists "audit_events_admin_read" on public.audit_events;
create policy "audit_events_admin_read" on public.audit_events for select to authenticated
using (public.has_admin_access());
drop policy if exists "audit_events_admin_insert" on public.audit_events;
create policy "audit_events_admin_insert" on public.audit_events for insert to authenticated
with check (actor_id = (select auth.uid()) and public.has_admin_access());

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
revoke update on public.profiles from authenticated;
grant update (approval_status, updated_at) on public.profiles to authenticated;
grant select, insert, update, delete on public.projects, public.classes, public.student_roster, public.teams, public.team_members to authenticated;
grant select, insert, update, delete on public.team_access to authenticated;
grant select, insert, update, delete on public.messages, public.attachments, public.materials, public.activities, public.growth_drafts, public.audit_events to authenticated;

insert into storage.buckets (id, name, public, file_size_limit)
values ('research-files', 'research-files', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

drop policy if exists "research_files_read_authorized" on storage.objects;
create policy "research_files_read_authorized" on storage.objects for select to authenticated
using (
  bucket_id = 'research-files'
  and (
    exists (
      select 1 from public.attachments a
      where a.storage_path = name and public.can_access_team(a.team_id)
    )
    or exists (
      select 1 from public.materials m
      where m.storage_path = name
        and ((m.project_id is not null and public.owns_project(m.project_id))
          or (m.team_id is not null and public.can_access_team(m.team_id) and m.access = 'student')
          or (m.scope = 'global' and m.access = 'student' and exists (
            select 1 from public.teams t join public.projects p on p.id = t.project_id
            where p.owner_id = m.owner_id and public.can_access_team(t.id)
          )))
    )
  )
);

drop policy if exists "research_files_teacher_upload" on storage.objects;
create policy "research_files_teacher_upload" on storage.objects for insert to authenticated
with check (
  bucket_id = 'research-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.current_app_role() = 'teacher'
);

drop policy if exists "research_files_teacher_delete" on storage.objects;
create policy "research_files_teacher_delete" on storage.objects for delete to authenticated
using (
  bucket_id = 'research-files'
  and (storage.foldername(name))[1] = (select auth.uid())::text
  and public.current_app_role() = 'teacher'
);
