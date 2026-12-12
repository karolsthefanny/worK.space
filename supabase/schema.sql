-- =============================================================================
-- worK.space — Schema v2 (Supabase / PostgreSQL)
-- Dinâmico, orientado a datas reais e 100% gerenciável pela interface.
--
-- Tabelas: profiles, subjects, tasks, task_subitems, schedule_anchors,
--          client_vault, vision_pillars, vision_goals
-- Segurança: Row Level Security em todas as tabelas (auth.uid() = user_id)
--            + políticas restritivas de posse para relações pai/filho.
-- Onboarding: o trigger cria APENAS o perfil. Nenhum dado é semeado à força;
--             o template inicial é opcional e carregado pela interface.
--
-- ATENÇÃO: este script substitui o schema v1 (remove as tabelas antigas).
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 0. LIMPEZA DO SCHEMA V1 (e reexecuções deste script)
-- -----------------------------------------------------------------------------
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop function if exists public.seed_user_workspace(uuid, text, text);

drop table if exists public.vision_items cascade;
drop table if exists public.vision_goals cascade;
drop table if exists public.vision_pillars cascade;
drop table if exists public.task_subitems cascade;
drop table if exists public.tasks cascade;
drop table if exists public.subjects cascade;
drop table if exists public.schedule_anchors cascade;
drop table if exists public.client_vault cascade;
drop table if exists public.profiles cascade;

-- -----------------------------------------------------------------------------
-- 1. UTILITÁRIOS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- 2. PROFILES (com username, tema light/dark, avatar e preferencias de foco)
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default '',
  username text unique,
  avatar text not null default 'initials',
  theme text not null default 'light' check (theme in ('light', 'dark')),
  default_focus_minutes integer not null default 30
    check (default_focus_minutes between 15 and 120),
  total_focused_minutes integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. SUBJECTS (Disciplinas / Matérias)
-- -----------------------------------------------------------------------------
create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  code text not null default '',
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'critical')),
  color text not null default 'lilac'
    check (color in ('lilac', 'pink', 'cyan', 'amber', 'emerald', 'slate')),
  notes text not null default '',
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

create index idx_subjects_user on public.subjects (user_id, order_index);

-- -----------------------------------------------------------------------------
-- 4. TASKS (motor unificado: acadêmico, trabalho e pessoal)
--    due_date        -> data real ISO (YYYY-MM-DD)
--    recurrence_rule -> none | weekly (mesmo dia da semana de due_date)
--                       | monthly_day (mesmo dia do mês de due_date)
--    completed_occurrences -> ocorrências concluídas de tarefas recorrentes
--    order_index     -> ordem no Kanban (drag-and-drop)
-- -----------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  domain text not null check (domain in ('academic', 'work', 'personal')),
  title text not null check (char_length(title) between 1 and 1000),
  notes text not null default '',
  category text not null default '',
  status text not null default 'pending'
    check (status in ('pending', 'in-progress', 'completed')),
  pot text check (pot in ('must_do', 'microdose', 'parking')),
  due_date date,
  due_time text check (due_time is null or due_time ~ '^[0-9]{2}:[0-9]{2}$'),
  recurrence_rule text not null default 'none'
    check (recurrence_rule in ('none', 'weekly', 'monthly_day')),
  completed_occurrences date[] not null default '{}',
  order_index integer not null default 0,
  subject_id uuid references public.subjects(id) on delete set null,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tasks_recurrence_requires_date
    check (recurrence_rule = 'none' or due_date is not null)
);

create index idx_tasks_user_domain on public.tasks (user_id, domain);
create index idx_tasks_user_due on public.tasks (user_id, due_date);
create index idx_tasks_user_status_order on public.tasks (user_id, status, order_index);

create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. TASK_SUBITEMS (checklists internos)
-- -----------------------------------------------------------------------------
create table public.task_subitems (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  text text not null check (char_length(text) between 1 and 1000),
  done boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

create index idx_task_subitems_task on public.task_subitems (task_id, order_index);
create index idx_task_subitems_user on public.task_subitems (user_id);

-- -----------------------------------------------------------------------------
-- 6. SCHEDULE_ANCHORS (compromissos fixos da grade semanal)
--    weekday: 1 = segunda ... 7 = domingo (ISO-8601)
-- -----------------------------------------------------------------------------
create table public.schedule_anchors (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  weekday smallint not null check (weekday between 1 and 7),
  start_time text not null check (start_time ~ '^[0-9]{2}:[0-9]{2}$'),
  end_time text not null default '' check (end_time = '' or end_time ~ '^[0-9]{2}:[0-9]{2}$'),
  title text not null check (char_length(title) between 1 and 160),
  domain text not null check (domain in ('academic', 'work', 'personal')),
  tone text not null default 'lilac'
    check (tone in ('lilac', 'pink', 'cyan', 'amber', 'emerald', 'slate')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index idx_schedule_anchors_user on public.schedule_anchors (user_id, weekday, start_time);

-- -----------------------------------------------------------------------------
-- 7. CLIENT_VAULT (senha criptografada com AES-256-GCM no servidor Next.js)
-- -----------------------------------------------------------------------------
create table public.client_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  client_name text not null check (char_length(client_name) between 1 and 200),
  cnpj text not null default '',
  cpf_login text not null default '',
  access_code text not null default '',
  encrypted_password text,
  purpose text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_client_vault_user on public.client_vault (user_id, client_name);

create trigger trg_client_vault_updated_at
  before update on public.client_vault
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. VISION_PILLARS + VISION_GOALS (Mapa de Visão 2027)
--    horizon = pillar   -> meta vinculada a um pilar (pillar_id obrigatório)
--    horizon = semester | quarter | month -> marco temporal (period_key obrigatório)
--    period_key: 2027-S1, 2027-Q3, 2027-07 ...
-- -----------------------------------------------------------------------------
create table public.vision_pillars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  tag text not null default '',
  color text not null default 'lilac'
    check (color in ('lilac', 'pink', 'cyan', 'amber', 'emerald', 'slate')),
  order_index integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.vision_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  pillar_id uuid references public.vision_pillars(id) on delete cascade,
  horizon text not null check (horizon in ('pillar', 'semester', 'quarter', 'month')),
  period_key text,
  text text not null check (char_length(text) between 1 and 1000),
  done boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz not null default now(),
  constraint vision_goals_shape check (
    (horizon = 'pillar' and pillar_id is not null)
    or (horizon <> 'pillar' and period_key is not null)
  )
);

create index idx_vision_pillars_user on public.vision_pillars (user_id, order_index);
create index idx_vision_goals_user on public.vision_goals (user_id, horizon, order_index);

-- -----------------------------------------------------------------------------
-- 9. ROW LEVEL SECURITY
-- -----------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy profiles_select_own on public.profiles
  for select using (auth.uid() = id);
create policy profiles_insert_own on public.profiles
  for insert with check (auth.uid() = id);
create policy profiles_update_own on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);
create policy profiles_delete_own on public.profiles
  for delete using (auth.uid() = id);

do $$
declare
  t text;
begin
  foreach t in array array[
    'subjects', 'tasks', 'task_subitems', 'schedule_anchors',
    'client_vault', 'vision_pillars', 'vision_goals'
  ]
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy %I on public.%I for select using (auth.uid() = user_id)',
      t || '_select_own', t);
    execute format(
      'create policy %I on public.%I for insert with check (auth.uid() = user_id)',
      t || '_insert_own', t);
    execute format(
      'create policy %I on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)',
      t || '_update_own', t);
    execute format(
      'create policy %I on public.%I for delete using (auth.uid() = user_id)',
      t || '_delete_own', t);
  end loop;
end $$;

-- Políticas restritivas: impedem vincular registros a pais de outro usuário.
create policy task_subitems_parent_owner on public.task_subitems
  as restrictive for all
  using (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()))
  with check (exists (select 1 from public.tasks t where t.id = task_id and t.user_id = auth.uid()));

create policy tasks_subject_owner on public.tasks
  as restrictive for all
  using (subject_id is null or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()))
  with check (subject_id is null or exists (select 1 from public.subjects s where s.id = subject_id and s.user_id = auth.uid()));

create policy vision_goals_pillar_owner on public.vision_goals
  as restrictive for all
  using (pillar_id is null or exists (select 1 from public.vision_pillars p where p.id = pillar_id and p.user_id = auth.uid()))
  with check (pillar_id is null or exists (select 1 from public.vision_pillars p where p.id = pillar_id and p.user_id = auth.uid()));

-- -----------------------------------------------------------------------------
-- 10. ONBOARDING: cria somente o perfil (sem dados fixos)
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name)
  values (
    new.id,
    new.email,
    coalesce(nullif(new.raw_user_meta_data->>'full_name', ''), split_part(coalesce(new.email, ''), '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Recria perfis de usuarios que ja existiam antes desta migracao.
insert into public.profiles (id, email, full_name)
select
  u.id,
  u.email,
  coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), split_part(coalesce(u.email, ''), '@', 1))
from auth.users u
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- 11. PERMISSOES EXPLICITAS (evita "permission denied for table ...")
-- -----------------------------------------------------------------------------
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public
  grant usage, select on sequences to authenticated, service_role;

-- Funcao auxiliar para bloquear cadastro duplicado de e-mail
create or replace function public.check_email_registered(p_email text)
returns boolean
language sql
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from auth.users where lower(email) = lower(trim(p_email))
  );
$$;

grant execute on function public.check_email_registered(text) to anon, authenticated, service_role;

-- Atualiza imediatamente o cache de schema do PostgREST (API do Supabase)
notify pgrst, 'reload schema';
