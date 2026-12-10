create extension if not exists pgcrypto;
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create table if not exists public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  display_name text not null default '',
  role text not null default 'pending' check (role in ('pending', 'admin')),
  active boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace function private.create_toolkit_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(user_id, email, display_name)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'name', ''))
  on conflict (user_id) do nothing;
  return new;
end;
$$;
revoke all on function private.create_toolkit_profile() from public;
drop trigger if exists on_toolkit_user_created on auth.users;
create trigger on_toolkit_user_created after insert on auth.users
for each row execute function private.create_toolkit_profile();

create or replace function private.is_toolkit_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = (select auth.uid()) and p.role = 'admin' and p.active = true
  );
$$;
revoke all on function private.is_toolkit_admin() from public;
grant execute on function private.is_toolkit_admin() to authenticated;

create table if not exists public.game_settings (
  id text primary key default 'main' check (id = 'main'),
  current_date date not null default '1910-01-01',
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);
insert into public.game_settings(id) values ('main') on conflict (id) do nothing;

create table if not exists public.date_logs (
  id uuid primary key default gen_random_uuid(),
  previous_date date not null,
  new_date date not null,
  note text not null default '',
  changed_by uuid references auth.users(id),
  changed_at timestamptz not null default now()
);
create table if not exists public.history_bookmarks (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.calculations (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create table if not exists public.budget_versions (
  id uuid primary key default gen_random_uuid(),
  year integer not null,
  payload jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.calculation_templates (
  id uuid primary key default gen_random_uuid(),
  payload jsonb not null,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  action text not null,
  details jsonb not null default '{}'::jsonb,
  actor_id uuid references auth.users(id),
  created_at timestamptz not null default now()
);
create table if not exists public.workspace_snapshots (
  id text primary key check (id = 'operators-shared'),
  payload jsonb not null,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.game_settings enable row level security;
alter table public.date_logs enable row level security;
alter table public.history_bookmarks enable row level security;
alter table public.calculations enable row level security;
alter table public.budget_versions enable row level security;
alter table public.calculation_templates enable row level security;
alter table public.audit_logs enable row level security;
alter table public.workspace_snapshots enable row level security;

grant usage on schema public to authenticated;
grant select on public.profiles to authenticated;
grant select, insert, update on public.game_settings to authenticated;
grant select, insert, update on public.date_logs, public.history_bookmarks, public.calculations, public.budget_versions, public.calculation_templates, public.audit_logs to authenticated;
grant select, insert, update on public.workspace_snapshots to authenticated;

drop policy if exists "profiles_read_self" on public.profiles;
create policy "profiles_read_self" on public.profiles for select to authenticated using (user_id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['game_settings','date_logs','history_bookmarks','calculations','budget_versions','calculation_templates','audit_logs','workspace_snapshots'] loop
    execute format('drop policy if exists "admin_all_%s" on public.%I', t, t);
    execute format('create policy "admin_all_%s" on public.%I for all to authenticated using ((select private.is_toolkit_admin())) with check ((select private.is_toolkit_admin()))', t, t);
  end loop;
end $$;
