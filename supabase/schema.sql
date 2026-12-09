-- =============================================================================
-- KarolOS // worK.space — Schema SQL Completo (Supabase / PostgreSQL)
-- Tabelas: profiles, tasks, task_subitems, client_vault, vision_items
-- Seguranca: Row Level Security (RLS) ativo em todas as tabelas
-- Onboarding: Trigger automatico para popular o workspace de novos usuarios
-- =============================================================================

create extension if not exists "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. FUNCAO UTILITARIA PARA UPDATED_AT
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
-- 2. TABELA: profiles
-- -----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text not null default 'Karol Menezes',
  weekly_schedule jsonb not null default '[]'::jsonb,
  vault_seeded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

alter table public.profiles enable row level security;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
  on public.profiles for insert
  with check (auth.uid() = id);

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_delete_own" on public.profiles;
create policy "profiles_delete_own"
  on public.profiles for delete
  using (auth.uid() = id);

-- -----------------------------------------------------------------------------
-- 3. TABELA: tasks
-- -----------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  area text not null check (area in ('trabalho', 'pote1', 'pote3', 'academico', 'ritual')),
  title text not null,
  deadline text not null default '',
  category text not null default '',
  status text not null default 'pending' check (status in ('pending', 'in-progress', 'completed')),
  notes text not null default '',
  meta text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tasks_user_area on public.tasks (user_id, area, sort_order);

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

alter table public.tasks enable row level security;

drop policy if exists "tasks_select_own" on public.tasks;
create policy "tasks_select_own"
  on public.tasks for select
  using (auth.uid() = user_id);

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own"
  on public.tasks for insert
  with check (auth.uid() = user_id);

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own"
  on public.tasks for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own"
  on public.tasks for delete
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 4. TABELA: task_subitems
-- -----------------------------------------------------------------------------
create table if not exists public.task_subitems (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  text text not null,
  done boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_task_subitems_task on public.task_subitems (task_id, sort_order);
create index if not exists idx_task_subitems_user on public.task_subitems (user_id);

alter table public.task_subitems enable row level security;

drop policy if exists "task_subitems_select_own" on public.task_subitems;
create policy "task_subitems_select_own"
  on public.task_subitems for select
  using (auth.uid() = user_id);

drop policy if exists "task_subitems_insert_own" on public.task_subitems;
create policy "task_subitems_insert_own"
  on public.task_subitems for insert
  with check (auth.uid() = user_id);

drop policy if exists "task_subitems_update_own" on public.task_subitems;
create policy "task_subitems_update_own"
  on public.task_subitems for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "task_subitems_delete_own" on public.task_subitems;
create policy "task_subitems_delete_own"
  on public.task_subitems for delete
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 5. TABELA: client_vault (senhas criptografadas com AES-256-GCM no servidor)
-- -----------------------------------------------------------------------------
create table if not exists public.client_vault (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_name text not null,
  cnpj text not null default '',
  cpf_login text not null default '',
  access_code text not null default '',
  encrypted_password text,
  purpose text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_client_vault_user on public.client_vault (user_id, client_name);

drop trigger if exists trg_client_vault_updated_at on public.client_vault;
create trigger trg_client_vault_updated_at
  before update on public.client_vault
  for each row execute function public.set_updated_at();

alter table public.client_vault enable row level security;

drop policy if exists "client_vault_select_own" on public.client_vault;
create policy "client_vault_select_own"
  on public.client_vault for select
  using (auth.uid() = user_id);

drop policy if exists "client_vault_insert_own" on public.client_vault;
create policy "client_vault_insert_own"
  on public.client_vault for insert
  with check (auth.uid() = user_id);

drop policy if exists "client_vault_update_own" on public.client_vault;
create policy "client_vault_update_own"
  on public.client_vault for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "client_vault_delete_own" on public.client_vault;
create policy "client_vault_delete_own"
  on public.client_vault for delete
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 6. TABELA: vision_items (Mapa de Visao 2027)
-- -----------------------------------------------------------------------------
create table if not exists public.vision_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('pillar_goal', 'semester', 'quarter', 'month')),
  group_key text not null,
  group_title text not null,
  group_badge text not null default '',
  group_color text not null default 'lilac',
  text text not null,
  done boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_vision_items_user_kind on public.vision_items (user_id, kind, sort_order);

alter table public.vision_items enable row level security;

drop policy if exists "vision_items_select_own" on public.vision_items;
create policy "vision_items_select_own"
  on public.vision_items for select
  using (auth.uid() = user_id);

drop policy if exists "vision_items_insert_own" on public.vision_items;
create policy "vision_items_insert_own"
  on public.vision_items for insert
  with check (auth.uid() = user_id);

drop policy if exists "vision_items_update_own" on public.vision_items;
create policy "vision_items_update_own"
  on public.vision_items for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "vision_items_delete_own" on public.vision_items;
create policy "vision_items_delete_own"
  on public.vision_items for delete
  using (auth.uid() = user_id);

-- -----------------------------------------------------------------------------
-- 7. SEED AUTOMATICO PARA NOVOS USUARIOS (TRIGGER ON AUTH.USERS)
-- Popula Grade Semanal, Sistema dos 3 Potes, Disciplinas, Ritual, Blocos Fiscais
-- e Mapa de Visao 2027 automaticamente no cadastro.
-- Nota: client_vault e populado pelo backend Next.js com criptografia AES-256-GCM
-- na primeira abertura do /workspace para que VAULT_ENCRYPTION_KEY nunca fique no SQL.
-- -----------------------------------------------------------------------------
create or replace function public.seed_user_workspace(
  p_user_id uuid,
  p_email text,
  p_full_name text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_task_id uuid;
  v_schedule jsonb := '[
    {
      "day": "Segunda",
      "badge": "OURO",
      "highlight": "amber",
      "footer": "Maior tracao da semana",
      "blocks": [
        {"time": "08h-12h", "text": "Trabalho Presencial (Entregas dia 21)", "tone": "default"},
        {"time": "12h30-16h", "text": "Casa (1h30) + Vitoria rapida Google", "tone": "default"},
        {"time": "Sem aula a noite", "text": "17h-19h: E-book rascunho | 20h-21h30: Microdose LFC", "tone": "amber"}
      ]
    },
    {
      "day": "Terca",
      "badge": "UFS FULL",
      "highlight": "default",
      "footer": "Descanso pos-23h30",
      "blocks": [
        {"time": "08h-12h (HO)", "text": "Disponivel chefe + 09h30-11h: Microdose LFC", "tone": "lilac"},
        {"time": "13h30-22h", "text": "Aulas UFS (tarde e noite)", "tone": "muted"},
        {"time": "22h-23h30 (Onibus)", "text": "Audio NotebookLM no trajeto", "tone": "cyan"}
      ]
    },
    {
      "day": "Quarta",
      "badge": "NOITE LIVRE",
      "highlight": "default",
      "footer": "Noite produtiva",
      "blocks": [
        {"time": "08h-12h", "text": "Trabalho Presencial", "tone": "default"},
        {"time": "12h30-18h", "text": "Tarde livre: Casa + Pomodoro LFC", "tone": "cyan"},
        {"time": "18h30-20h30", "text": "Noite Eng. de Dados (teoria)", "tone": "lilac"}
      ]
    },
    {
      "day": "Quinta",
      "badge": "UFS FULL",
      "highlight": "default",
      "footer": "Chegar e dormir",
      "blocks": [
        {"time": "08h-12h (HO)", "text": "Demandas chefe + Post UFS LinkedIn", "tone": "lilac"},
        {"time": "13h30-22h", "text": "Aulas UFS", "tone": "muted"},
        {"time": "22h-23h30 (Onibus)", "text": "Audio NotebookLM no fone", "tone": "cyan"}
      ]
    },
    {
      "day": "Sexta",
      "badge": "SEXTOU",
      "highlight": "default",
      "footer": "Sexta livre",
      "blocks": [
        {"time": "08h-12h", "text": "Trabalho (Entrega dia 25)", "tone": "default"},
        {"time": "12h30-18h", "text": "Tarde: Casa + Simulado LFC", "tone": "cyan"},
        {"time": "Noite Livre", "text": "Descanso 100% sem culpa", "tone": "emerald"}
      ]
    },
    {
      "day": "Sabado",
      "badge": "FDS",
      "highlight": "default",
      "footer": "Equilibrio",
      "blocks": [
        {"time": "10h-13h", "text": "Casa e Almoco (~3h)", "tone": "muted"},
        {"time": "14h30-18h", "text": "Estudo relaxado (Eng. Dados + LFC)", "tone": "lilac"},
        {"time": "19h-21h", "text": "Jantar com os pais", "tone": "pink"}
      ]
    },
    {
      "day": "Domingo",
      "badge": "BLINDADO",
      "highlight": "pink",
      "footer": "Recarga total",
      "blocks": [
        {"time": "10h-18h (Quinzenal)", "text": "Dia do Namorado blindado", "tone": "pink"},
        {"time": "20h-20h15", "text": "Ritual Semanal (15 min)", "tone": "lilac"}
      ]
    }
  ]'::jsonb;
begin
  -- Profile + Grade Semanal
  insert into public.profiles (id, email, full_name, weekly_schedule)
  values (
    p_user_id,
    p_email,
    coalesce(nullif(trim(p_full_name), ''), 'Karol Menezes'),
    v_schedule
  )
  on conflict (id) do update
    set email = excluded.email,
        weekly_schedule = case
          when jsonb_array_length(public.profiles.weekly_schedule) = 0 then excluded.weekly_schedule
          else public.profiles.weekly_schedule
        end;

  -- Evita duplicacao se o usuario ja possuir tarefas
  if exists (select 1 from public.tasks where user_id = p_user_id limit 1) then
    return;
  end if;

  -- POTE 1 (Must-Do de Hoje)
  insert into public.tasks (user_id, area, title, meta, status, sort_order) values
    (p_user_id, 'pote1', 'Entregas Trabalho dia 21', 'Liquidar pela manha', 'completed', 1),
    (p_user_id, 'pote1', 'Post Google Masterclass + Desafios 1 & 2', 'Vitoria rapida 15 min', 'pending', 2),
    (p_user_id, 'pote1', 'E-book Innovation Hub versao rascunho', 'Bloco fechado 1h30', 'pending', 3);

  -- POTE 3 (Estacionamento de Ideias)
  insert into public.tasks (user_id, area, title, category, status, sort_order) values
    (p_user_id, 'pote3', 'DcompMulheres site e padronizacao quinzenal', 'Comunidade', 'pending', 1),
    (p_user_id, 'pote3', 'LeucoScan MKT (planejamento pos-MVP)', 'Startup', 'pending', 2),
    (p_user_id, 'pote3', 'Post UFS LinkedIn (agendado para quinta)', 'Networking', 'pending', 3);

  -- DISCIPLINAS UFS (Vertente Academica)
  insert into public.tasks (user_id, area, title, deadline, category, notes, status, sort_order) values
    (p_user_id, 'academico', 'Linguagens Formais e Computabilidade', 'Prova 06/10', 'Prioridade Altissima', 'Estudar do zero via microdoses de 30m + audio NotebookLM.', 'pending', 1),
    (p_user_id, 'academico', 'Engenharia de Dados', 'Prova 06/10', 'Alta / Media', 'Ativacao de banco concluida. Revisar conceitos teoricos na quarta.', 'pending', 2),
    (p_user_id, 'academico', 'Fundamentos de IA', 'Em andamento', 'Media', 'Acompanhar slides e exercicios semanais.', 'pending', 3),
    (p_user_id, 'academico', 'Qualidade de Software', 'Em andamento', 'Regular', 'Manter entregas em dia.', 'pending', 4),
    (p_user_id, 'academico', 'Lab de Redes', 'Em andamento', 'Baixa', 'Foco nas proximas praticas de laboratorio.', 'pending', 5);

  -- RITUAL SEMANAL (15 min)
  insert into public.tasks (user_id, area, title, meta, notes, status, sort_order) values
    (p_user_id, 'ritual', 'Descarrego no Gemini (5 min)', '01', 'Despejar pendencias novas, prazos e imprevistos para filtrar prioridades.', 'pending', 1),
    (p_user_id, 'ritual', 'Checar Ancoras na Agenda (2 min)', '02', 'Identificar dias de aula ate 22h e janelas livres da semana.', 'pending', 2),
    (p_user_id, 'ritual', 'Atualizar Keep 3 Potes (3 min)', '03', 'Definir ate 3 acoes no Pote 1, microdose no Pote 2 e estacionar o resto.', 'pending', 3),
    (p_user_id, 'ritual', 'Gerar Audio no NotebookLM (5 min)', '04', 'Subir proximo conteudo de LFC e baixar resumo em audio para o onibus.', 'pending', 4);

  -- BLOCOS FISCAIS (Vertente Trabalho) + SUBITENS
  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao das Certidoes', '01', 'Certidoes', 'pending', 'Verificar certidoes de todas as empresas listadas', 1)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'EOS / Edson refrigeracao', false, 1),
    (v_task_id, p_user_id, 'EX Solucoes', false, 2),
    (v_task_id, p_user_id, 'Helder gas', false, 3),
    (v_task_id, p_user_id, 'Pecuagri', false, 4),
    (v_task_id, p_user_id, 'Celio Menezes', false, 5),
    (v_task_id, p_user_id, 'AC Construcoes / Carla R', false, 6),
    (v_task_id, p_user_id, 'AL video', false, 7),
    (v_task_id, p_user_id, 'Anderson individual', false, 8),
    (v_task_id, p_user_id, 'Anderson LTDA', false, 9),
    (v_task_id, p_user_id, 'Braseng', false, 10),
    (v_task_id, p_user_id, 'Dantas transporte', false, 11),
    (v_task_id, p_user_id, 'Edson tendas', false, 12),
    (v_task_id, p_user_id, 'EIPE', false, 13),
    (v_task_id, p_user_id, 'Emporio', false, 14),
    (v_task_id, p_user_id, 'JGAM / Doce Encanto', false, 15),
    (v_task_id, p_user_id, 'Mago Diesel', false, 16),
    (v_task_id, p_user_id, 'Mandarina', false, 17),
    (v_task_id, p_user_id, 'Pedro Francisco', false, 18),
    (v_task_id, p_user_id, 'Senhor do Bonfim MT', false, 19),
    (v_task_id, p_user_id, 'Sua Loja', false, 20),
    (v_task_id, p_user_id, 'Top Midia', false, 21),
    (v_task_id, p_user_id, 'Uescle', false, 22),
    (v_task_id, p_user_id, 'Via Aracaju', false, 23),
    (v_task_id, p_user_id, 'Aquazoo manutencao', false, 24),
    (v_task_id, p_user_id, 'Aquazoo lagos', false, 25);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Verificacao dos Certificados Digitais', '01', 'Certidoes', 'completed', 'Verificar certificados que vencerao no mes corrente', 2)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Conferir relatorios de validades dos e-CNPJ e e-CPF', true, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao Nota Fiscal Ygor & Celio', '01-05', 'Notas Fiscais', 'completed', 'Prazo ate o dia 05', 3)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Ygor', true, 1),
    (v_task_id, p_user_id, 'Celio Menezes', true, 2);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'NF e RANFs', '01-05', 'Notas Fiscais', 'in-progress', 'Aqua Servicos para Shopping Jardins', 4)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Aqua Servicos para Shopping Jardins', true, 1),
    (v_task_id, p_user_id, 'Carla Roberta (184)', false, 2),
    (v_task_id, p_user_id, 'Gedickson (185)', false, 3);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao de Pro-labore e DARF', '01-05', 'Folha / RH', 'pending', 'Gerar folhas e guias de recolhimento', 5)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Nil lanches (200 / 150)', false, 1),
    (v_task_id, p_user_id, 'Relotec', false, 2),
    (v_task_id, p_user_id, 'Bahia Trasp (216)', false, 3);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao de Notas Fiscais (ate R$ 25.000,00)', '01-30', 'Notas Fiscais', 'in-progress', 'Acompanhamento de teto durante o mes', 6)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'X Massas', true, 1),
    (v_task_id, p_user_id, 'X Paes', false, 2);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Atualizacoes das Certidoes via VERI', '01-30', 'Certidoes', 'pending', 'Sincronizar dados nos portais oficiais', 7)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'FGTS', false, 1),
    (v_task_id, p_user_id, 'Estadual', false, 2),
    (v_task_id, p_user_id, 'Receita Federal', false, 3),
    (v_task_id, p_user_id, 'Trabalhista', false, 4);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao do Boleto Sistema Martins', '03', 'Boletos', 'completed', 'Gerar cobrancas Martins', 8)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'X Paes', true, 1),
    (v_task_id, p_user_id, 'X Massas', true, 2);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao do FGTS', '05', 'Folha / RH', 'completed', 'Prazo limite dia 05', 9)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Carla Roberta', true, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao do Boleto VERI IMK', '05', 'Boletos', 'completed', 'Boleto mensal VERI', 10)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'IMK (ok)', true, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao Contra Cheque Adiantamento', '10', 'Folha / RH', 'pending', 'Adiantamento quinzenal', 11)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Geanio', false, 1),
    (v_task_id, p_user_id, 'Rooselwelt', false, 2);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao do PGMEI Mensal', '15', 'MEI / PGMEI', 'in-progress', 'Guias DAS dos 15 microempreendedores', 12)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Adenilton (CNPJ: 66.270.888/0001-90)', true, 1),
    (v_task_id, p_user_id, 'Adriane (CNPJ: 58.173.685/0001-58)', true, 2),
    (v_task_id, p_user_id, 'Daniel (CNPJ: 59.178.397/0001-59)', false, 3),
    (v_task_id, p_user_id, 'Dayane (CNPJ: 35.241.797/0001-01)', false, 4),
    (v_task_id, p_user_id, 'Dortas (CNPJ: 42.728.294/0001-12)', false, 5),
    (v_task_id, p_user_id, 'Eliel (CNPJ: 57.434.024/0001-76)', false, 6),
    (v_task_id, p_user_id, 'Geanio (CNPJ: 64.455.608/0001-93)', false, 7),
    (v_task_id, p_user_id, 'Genisson (CNPJ: 58.783.316/0001-87)', false, 8),
    (v_task_id, p_user_id, 'Gilton Fabio (CNPJ: 16.662.640/0001-05)', false, 9),
    (v_task_id, p_user_id, 'Irnayse (CNPJ: 63.145.243/0001-38)', false, 10),
    (v_task_id, p_user_id, 'Jocelino (CNPJ: 63.507.499/0001-48)', false, 11),
    (v_task_id, p_user_id, 'Joelma (CNPJ: 30.386.885/0001-70)', false, 12),
    (v_task_id, p_user_id, 'Jose Edson (CNPJ: 65.200.849/0001-54)', false, 13),
    (v_task_id, p_user_id, 'Pedrinho (CNPJ: 66.562.328/0001-00)', false, 14),
    (v_task_id, p_user_id, 'Walisson (CNPJ: 28.593.302/0001-30)', false, 15);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao DAE INSS e FGTS (Nao tem Pro-labore)', '15', 'Folha / RH', 'pending', 'Guias DAE', 13)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Geanio (CNPJ: 64.455.608/0001-93)', false, 1),
    (v_task_id, p_user_id, 'Roosewelt (CNPJ: 55.687.237/0001-84)', false, 2),
    (v_task_id, p_user_id, 'Pedro Ant. (CNPJ: 66.562.328/0001-00)', false, 3);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao das 2 Notas Fatura IMK', '15-20', 'Notas Fiscais', 'pending', 'Gerar as 2 faturas IMK', 14)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'IMK - Fatura 1', false, 1),
    (v_task_id, p_user_id, 'IMK - Fatura 2', false, 2);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Nota Fatura SULGIPE', '20', 'Notas Fiscais', 'pending', 'Celio Menezes', 15)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'CELIO (CNPJ: 11.957.466/0001-04)', false, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao Nota Fatura PETROS SEALS', '20', 'Notas Fiscais', 'pending', 'Celio Menezes', 16)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'CELIO (CNPJ: 11.957.466/0001-04)', false, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Parcelamento do MEI (11 Clientes)', '20', 'Parcelamento', 'pending', 'Acessar e-CAC / Gov com senhas e CS no Cofre', 17)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Maria Joelma (CNPJ: 30.386.885/0001-70)', false, 1),
    (v_task_id, p_user_id, 'Milson / Jack Pescados (CNPJ: 32.363.049/0001-03)', false, 2),
    (v_task_id, p_user_id, 'Jose Augusto Dortas (CNPJ: 42.728.294/0001-12)', false, 3),
    (v_task_id, p_user_id, 'Adriane (CNPJ: 33.216.351/0001-93)', false, 4),
    (v_task_id, p_user_id, 'Dayane Rosario (CNPJ: 35.241.797/0001-01)', false, 5),
    (v_task_id, p_user_id, 'Icaro (CNPJ: 51.288.649/0001-90)', false, 6),
    (v_task_id, p_user_id, 'Everaldo Jr (CNPJ: 23.249.381/0001-42)', false, 7),
    (v_task_id, p_user_id, 'Jislene (CNPJ: 20.021.842/0001-37)', false, 8),
    (v_task_id, p_user_id, 'Marcelo do Porco (CNPJ: 35.575.370/0001-31)', false, 9),
    (v_task_id, p_user_id, 'Irma Ana / Brigido Corretora (CNPJ: 07.040.854/0001-40)', false, 10),
    (v_task_id, p_user_id, 'Aldinete (CNPJ: 14.192.360/0001-47)', false, 11);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Regularize DARF Prestacao PGFN', '25', 'Parcelamento', 'pending', 'Guias Regularize PGFN', 18)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'JR CONECT / Everaldo Jr (CNPJ: 23.249.381/0001-42)', false, 1),
    (v_task_id, p_user_id, 'DORTAS (CNPJ: 42.728.294/0001-12)', false, 2),
    (v_task_id, p_user_id, 'LILYAN EVANNY (procuracao)', false, 3);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao Contra Cheque Mensal', '25', 'Folha / RH', 'pending', 'Contra cheques mensais dos colaboradores', 19)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'SILVIA', false, 1),
    (v_task_id, p_user_id, 'Geanio', false, 2),
    (v_task_id, p_user_id, 'Rooselwelt', false, 3),
    (v_task_id, p_user_id, 'Murillo', false, 4);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Folha de Ponto com Escala', '30', 'Folha / RH', 'pending', 'Escala mensal de fechamento', 20)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'ROOSEWELT', false, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao da Nota MEI (Toda Segunda)', 'recorrente', 'Notas Fiscais', 'in-progress', 'Recorrencia semanal', 21)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Silvania (CNPJ: 03.427.129/0002-50)', false, 1);

  insert into public.tasks (user_id, area, title, deadline, category, status, notes, sort_order)
  values (p_user_id, 'trabalho', 'Emissao Nota MEI (2 vezes ao mes)', 'recorrente', 'Notas Fiscais', 'pending', 'Recorrencia quinzenal', 22)
  returning id into v_task_id;
  insert into public.task_subitems (task_id, user_id, text, done, sort_order) values
    (v_task_id, p_user_id, 'Camila (2x ao mes)', false, 1);

  -- MAPA DE VISAO 2027 (Pilares + Semestres + Trimestres + Meses)
  insert into public.vision_items (user_id, kind, group_key, group_title, group_badge, group_color, text, done, sort_order) values
    -- Pilares
    (p_user_id, 'pillar_goal', 'pil-acad', 'Academico & Formacao', 'SISTEMAS DE INFORMACAO // UFS', 'lilac', 'Aprovacao limpa nas disciplinas criticas de Sistemas de Informacao (UFS)', false, 1),
    (p_user_id, 'pillar_goal', 'pil-acad', 'Academico & Formacao', 'SISTEMAS DE INFORMACAO // UFS', 'lilac', 'Definir tema, escopo e orientador do TCC em 2027.1', false, 2),
    (p_user_id, 'pillar_goal', 'pil-acad', 'Academico & Formacao', 'SISTEMAS DE INFORMACAO // UFS', 'lilac', 'Consolidar rotina de estudo ativo sem virar madrugadas', true, 3),

    (p_user_id, 'pillar_goal', 'pil-career', 'Carreira Tech', 'QA, UI/UX & PRODUCT OWNERSHIP', 'cyan', 'Conquistar oportunidade em Produto / QA / UI/UX Design', false, 4),
    (p_user_id, 'pillar_goal', 'pil-career', 'Carreira Tech', 'QA, UI/UX & PRODUCT OWNERSHIP', 'cyan', 'Publicar worK.space e mais 2 cases completos de UX & Produto no portfolio', true, 5),
    (p_user_id, 'pillar_goal', 'pil-career', 'Carreira Tech', 'QA, UI/UX & PRODUCT OWNERSHIP', 'cyan', 'Obter certificacao em Product Ownership ou Qualidade de Software', false, 6),

    (p_user_id, 'pillar_goal', 'pil-innov', 'Inovacao & Startups', 'LEUCOSCAN & PROJETOS', 'pink', 'Estruturar posicionamento e MVP validado da LeucoScan', false, 7),
    (p_user_id, 'pillar_goal', 'pil-innov', 'Inovacao & Startups', 'LEUCOSCAN & PROJETOS', 'pink', 'Lancar portal e identidade quinzenal do DcompMulheres', false, 8),
    (p_user_id, 'pillar_goal', 'pil-innov', 'Inovacao & Startups', 'LEUCOSCAN & PROJETOS', 'pink', 'Concluir entregas de e-books e sprints do AVAL (Innovation Hub)', false, 9),

    (p_user_id, 'pillar_goal', 'pil-life', 'Vida Pessoal & Equilibrio', 'BEM-ESTAR & AUTONOMIA', 'cyan', 'Manter domingos blindados para relacionamento, familia e descanso', false, 10),
    (p_user_id, 'pillar_goal', 'pil-life', 'Vida Pessoal & Equilibrio', 'BEM-ESTAR & AUTONOMIA', 'cyan', 'Construir reserva financeira solida com planejamento mensal', false, 11),
    (p_user_id, 'pillar_goal', 'pil-life', 'Vida Pessoal & Equilibrio', 'BEM-ESTAR & AUTONOMIA', 'cyan', 'Realizar viagem de ferias e autocuidado em 2027.2', false, 12),

    -- Semestres
    (p_user_id, 'semester', '2027-s1', '1o Semestre 2027 (2027.1)', 'FUNDACAO & PORTFOLIO', 'cyan', 'Concluir ciclo semestral de Sistemas de Informacao (UFS) + iniciar TCC', false, 1),
    (p_user_id, 'semester', '2027-s1', '1o Semestre 2027 (2027.1)', 'FUNDACAO & PORTFOLIO', 'cyan', 'Publicar worK.space com backend real no portfolio Tech', true, 2),
    (p_user_id, 'semester', '2027-s1', '1o Semestre 2027 (2027.1)', 'FUNDACAO & PORTFOLIO', 'cyan', 'Estruturar presenca digital da LeucoScan & DcompMulheres', false, 3),

    (p_user_id, 'semester', '2027-s2', '2o Semestre 2027 (2027.2)', 'CONSOLIDACAO & CARREIRA', 'cyan', 'Atuacao focada em Product Ownership / QA / UI/UX', false, 4),
    (p_user_id, 'semester', '2027-s2', '2o Semestre 2027 (2027.2)', 'CONSOLIDACAO & CARREIRA', 'cyan', 'Desenvolvimento avancado do TCC e publicacao de artigo', false, 5),
    (p_user_id, 'semester', '2027-s2', '2o Semestre 2027 (2027.2)', 'CONSOLIDACAO & CARREIRA', 'cyan', 'Balanco anual 2027 e planejamento da reta final da graduacao', false, 6),

    -- Trimestres
    (p_user_id, 'quarter', '2027-q1', 'Q1 2027 (Jan-Mar)', 'ARRANQUE', 'cyan', 'Lancar site DcompMulheres + organizar backlog LeucoScan', false, 1),
    (p_user_id, 'quarter', '2027-q1', 'Q1 2027 (Jan-Mar)', 'ARRANQUE', 'cyan', 'Consolidar metodo de microdoses no worK.space', true, 2),
    (p_user_id, 'quarter', '2027-q2', 'Q2 2027 (Abr-Jun)', 'CONSTRUCAO', 'cyan', 'Fechar disciplinas UFS + oficializar proposta de TCC', false, 3),
    (p_user_id, 'quarter', '2027-q2', 'Q2 2027 (Abr-Jun)', 'CONSTRUCAO', 'cyan', 'Concluir case de UI/UX & Product Discovery no portfolio', false, 4),
    (p_user_id, 'quarter', '2027-q3', 'Q3 2027 (Jul-Set)', 'ACELERACAO', 'cyan', 'Processos seletivos foco PO / QA / UX Designer', false, 5),
    (p_user_id, 'quarter', '2027-q3', 'Q3 2027 (Jul-Set)', 'ACELERACAO', 'cyan', 'Sprint de validacao de produto na LeucoScan', false, 6),
    (p_user_id, 'quarter', '2027-q4', 'Q4 2027 (Out-Dez)', 'COLHEITA', 'cyan', 'Entrega da primeira versao do TCC + viagem de descanso', false, 7),

    -- Meses
    (p_user_id, 'month', '2027-m01', 'Janeiro 2027', 'JAN', 'cyan', 'Setup 2027 + worK.space publicado no portfolio', true, 1),
    (p_user_id, 'month', '2027-m02', 'Fevereiro 2027', 'FEV', 'cyan', 'Inicio semestre SI (UFS) + MVP DcompMulheres', false, 2),
    (p_user_id, 'month', '2027-m03', 'Marco 2027', 'MAR', 'cyan', 'Primeiras avaliacoes UFS com estudo ativo de 30m', false, 3),
    (p_user_id, 'month', '2027-m04', 'Abril 2027', 'ABR', 'cyan', 'Estudo para certificacao em Product Ownership / QA', false, 4),
    (p_user_id, 'month', '2027-m05', 'Maio 2027', 'MAI', 'cyan', 'Definicao oficial do tema e orientador de TCC', false, 5),
    (p_user_id, 'month', '2027-m06', 'Junho 2027', 'JUN', 'cyan', 'Encerramento 2027.1 + revisao semestral', false, 6),
    (p_user_id, 'month', '2027-m07', 'Julho 2027', 'JUL', 'cyan', 'Recesso estrategico & sprints LeucoScan', false, 7),
    (p_user_id, 'month', '2027-m08', 'Agosto 2027', 'AGO', 'cyan', 'Inicio 2027.2 + aplicacao vagas PO / QA / UX', false, 8),
    (p_user_id, 'month', '2027-m09', 'Setembro 2027', 'SET', 'cyan', 'Desenvolvimento do nucleo do TCC', false, 9),
    (p_user_id, 'month', '2027-m10', 'Outubro 2027', 'OUT', 'cyan', 'Submissao de artigo / evento academico', false, 10),
    (p_user_id, 'month', '2027-m11', 'Novembro 2027', 'NOV', 'cyan', 'Fechamento de disciplinas e reserva financeira', false, 11),
    (p_user_id, 'month', '2027-m12', 'Dezembro 2027', 'DEZ', 'cyan', 'Celebracao, descanso e mapa 2028', false, 12);
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  perform public.seed_user_workspace(
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, 'Usuario'), '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
