-- ===========================================================================
-- Fase 2: contas, convites e tabelas base (todas protegidas por RLS)
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

-- Configuração global (uma única linha). Registos abertos só quando signups_open = true.
create table public.app_config (
  id boolean primary key default true check (id),
  signups_open boolean not null default false
);
insert into public.app_config (id, signups_open) values (true, false);
alter table public.app_config enable row level security;

-- Convites: só quem tiver um código válido consegue criar conta.
create table public.invites (
  code text primary key check (code = lower(code) and char_length(code) >= 6),
  max_uses integer not null default 1 check (max_uses > 0),
  uses integer not null default 0 check (uses >= 0),
  expires_at timestamptz,
  note text,
  created_at timestamptz not null default now(),
  check (uses <= max_uses)
);
alter table public.invites enable row level security;

-- Perfis
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) between 1 and 60),
  timezone text not null default 'Europe/Lisbon',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

-- Treinos: no máximo um por dia por utilizador
create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_date date not null,
  plan_day text,
  created_at timestamptz not null default now(),
  unique (user_id, workout_date),
  unique (id, user_id)
);
alter table public.workouts enable row level security;

-- Séries registadas. A chave composta garante que o treino pertence ao mesmo utilizador.
create table public.exercise_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id uuid not null,
  exercise_key text not null check (char_length(exercise_key) between 1 and 80),
  set_number integer not null check (set_number between 1 and 50),
  reps integer not null check (reps between 0 and 1000),
  weight_kg numeric(6, 2) not null check (weight_kg between 0 and 1000),
  created_at timestamptz not null default now(),
  unique (workout_id, exercise_key, set_number),
  foreign key (workout_id, user_id) references public.workouts (id, user_id) on delete cascade
);
alter table public.exercise_logs enable row level security;
create index exercise_logs_user_exercise_idx on public.exercise_logs (user_id, exercise_key);

-- ---------------------------------------------------------------------------
-- Funções
-- ---------------------------------------------------------------------------
create function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

create trigger profiles_touch_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Bloqueia registos sem convite válido (a menos que os registos estejam abertos).
create function public.check_signup_allowed()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_open boolean;
  v_code text;
begin
  select signups_open into v_open from public.app_config where id;
  if coalesce(v_open, false) then
    return new;
  end if;

  v_code := lower(trim(coalesce(new.raw_user_meta_data ->> 'invite_code', '')));

  update public.invites
     set uses = uses + 1
   where code = v_code
     and uses < max_uses
     and (expires_at is null or expires_at > now());

  if not found then
    raise exception 'Convite inválido ou expirado' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger check_signup_allowed
  before insert on auth.users
  for each row execute function public.check_signup_allowed();

-- Cria o perfil quando a conta é criada.
create function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 60), '')
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Pedido mínimo usado para manter o projeto ativo (ver agendamento no GitHub).
create function public.ping()
returns timestamptz language sql stable set search_path = '' as $$
  select now()
$$;

-- As funções de gatilho não podem ser chamadas por ninguém através da API.
revoke execute on function public.check_signup_allowed() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.touch_updated_at() from public, anon, authenticated;
revoke execute on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Permissões: nada para anon; o mínimo para authenticated
-- ---------------------------------------------------------------------------
revoke all on all tables in schema public from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, timezone) on public.profiles to authenticated;

grant select, insert, delete on public.workouts to authenticated;
grant update (workout_date, plan_day) on public.workouts to authenticated;

grant select, insert, delete on public.exercise_logs to authenticated;
grant update (exercise_key, set_number, reps, weight_kg) on public.exercise_logs to authenticated;

-- ---------------------------------------------------------------------------
-- RLS: cada pessoa só vê e altera as suas próprias linhas
-- app_config e invites ficam sem políticas: ninguém lhes acede pela API.
-- ---------------------------------------------------------------------------
create policy "profiles: ler o próprio" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profiles: atualizar o próprio" on public.profiles
  for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "workouts: ler os próprios" on public.workouts
  for select to authenticated using (user_id = (select auth.uid()));
create policy "workouts: criar os próprios" on public.workouts
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "workouts: atualizar os próprios" on public.workouts
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "workouts: apagar os próprios" on public.workouts
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "exercise_logs: ler os próprios" on public.exercise_logs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "exercise_logs: criar os próprios" on public.exercise_logs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "exercise_logs: atualizar os próprios" on public.exercise_logs
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "exercise_logs: apagar os próprios" on public.exercise_logs
  for delete to authenticated using (user_id = (select auth.uid()));
