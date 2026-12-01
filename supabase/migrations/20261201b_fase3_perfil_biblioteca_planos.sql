-- ===========================================================================
-- Fase 3: questionário inicial, biblioteca de exercícios e planos de treino
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Perfil: respostas do questionário e dados do corpo (opcionais, com consentimento)
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column goal text check (goal in ('musculo', 'perder-gordura', 'forca', 'saude')),
  add column level text check (level in ('iniciante', 'intermedio', 'avancado')),
  add column days_per_week smallint check (days_per_week between 2 and 6),
  add column equipment text check (equipment in ('casa', 'halteres', 'ginasio')),
  add column session_minutes smallint check (session_minutes in (30, 45, 60, 90)),
  add column age smallint check (age between 16 and 100),
  add column height_cm smallint check (height_cm between 120 and 230),
  add column weight_kg numeric(5, 1) check (weight_kg between 30 and 300),
  add column sex text check (sex in ('masculino', 'feminino')),
  add column body_data_consent_at timestamptz,
  add column onboarding_completed_at timestamptz;

-- Dados do corpo: ou estão todos, ou não está nenhum; e só existem com consentimento.
alter table public.profiles
  add constraint profiles_body_data_all_or_none
    check (num_nonnulls(age, height_cm, weight_kg, sex) in (0, 4)),
  add constraint profiles_body_data_requires_consent
    check (num_nonnulls(age, height_cm, weight_kg, sex) = 0 or body_data_consent_at is not null);

grant update (
  goal, level, days_per_week, equipment, session_minutes,
  age, height_cm, weight_kg, sex, body_data_consent_at, onboarding_completed_at
) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Biblioteca de exercícios (só leitura para quem tem sessão)
-- ---------------------------------------------------------------------------
create table public.exercise_library (
  key text primary key check (key ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name_pt text not null check (char_length(name_pt) between 1 and 80),
  muscle_group text not null check (muscle_group in
    ('peito', 'costas', 'ombros', 'biceps', 'triceps', 'quadriceps', 'posterior', 'gluteos', 'gemeos', 'core')),
  movement text not null check (movement in
    ('empurrar-horizontal', 'empurrar-vertical', 'puxar-horizontal', 'puxar-vertical',
     'agachar', 'dobrar-anca', 'afundo', 'isolamento', 'core')),
  requires text not null check (requires in ('corpo', 'halteres', 'ginasio')),
  min_level text not null check (min_level in ('iniciante', 'intermedio', 'avancado')),
  is_compound boolean not null,
  is_timed boolean not null default false,
  -- Só se aceitam vídeos incorporados do YouTube (Fase 4).
  video_url text check (video_url is null or video_url ~ '^https://(www\.)?youtube(-nocookie)?\.com/embed/[A-Za-z0-9_-]{11}$'),
  created_at timestamptz not null default now()
);
alter table public.exercise_library enable row level security;

-- ---------------------------------------------------------------------------
-- Planos de treino (por utilizador)
-- ---------------------------------------------------------------------------
create table public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  days_per_week smallint not null check (days_per_week between 2 and 6),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
-- No máximo um plano ativo por utilizador.
create unique index plans_one_active_per_user on public.plans (user_id) where is_active;
alter table public.plans enable row level security;

create table public.plan_days (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position smallint not null check (position between 1 and 6),
  weekday smallint not null check (weekday between 1 and 7),
  name text not null check (char_length(name) between 1 and 60),
  focus text not null check (char_length(focus) between 1 and 120),
  unique (plan_id, position),
  unique (plan_id, weekday),
  unique (id, user_id),
  foreign key (plan_id, user_id) references public.plans (id, user_id) on delete cascade
);
alter table public.plan_days enable row level security;

create table public.plan_exercises (
  id uuid primary key default gen_random_uuid(),
  plan_day_id uuid not null,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  position smallint not null check (position between 1 and 12),
  exercise_key text not null references public.exercise_library (key),
  sets smallint not null check (sets between 1 and 10),
  reps_min smallint not null check (reps_min between 1 and 200),
  reps_max smallint not null check (reps_max between 1 and 200),
  rest_seconds smallint not null check (rest_seconds between 0 and 600),
  check (reps_min <= reps_max),
  unique (plan_day_id, position),
  unique (plan_day_id, exercise_key),
  foreign key (plan_day_id, user_id) references public.plan_days (id, user_id) on delete cascade
);
alter table public.plan_exercises enable row level security;

-- Índices nas chaves estrangeiras (desempenho)
create index plan_exercises_exercise_key_idx on public.plan_exercises (exercise_key);
create index plan_exercises_plan_day_user_idx on public.plan_exercises (plan_day_id, user_id);
create index plan_days_plan_user_idx on public.plan_days (plan_id, user_id);

-- ---------------------------------------------------------------------------
-- Permissões
-- ---------------------------------------------------------------------------
revoke all on public.exercise_library, public.plans, public.plan_days, public.plan_exercises from anon, authenticated;

grant select on public.exercise_library to authenticated;

grant select, insert, delete on public.plans to authenticated;
grant update (is_active) on public.plans to authenticated;

grant select, insert, delete on public.plan_days to authenticated;
grant update (position, weekday, name, focus) on public.plan_days to authenticated;

grant select, insert, delete on public.plan_exercises to authenticated;
grant update (position, exercise_key, sets, reps_min, reps_max, rest_seconds) on public.plan_exercises to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------
create policy "exercise_library: ler" on public.exercise_library
  for select to authenticated using (true);

create policy "plans: ler os próprios" on public.plans
  for select to authenticated using (user_id = (select auth.uid()));
create policy "plans: criar os próprios" on public.plans
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "plans: atualizar os próprios" on public.plans
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "plans: apagar os próprios" on public.plans
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "plan_days: ler os próprios" on public.plan_days
  for select to authenticated using (user_id = (select auth.uid()));
create policy "plan_days: criar os próprios" on public.plan_days
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "plan_days: atualizar os próprios" on public.plan_days
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "plan_days: apagar os próprios" on public.plan_days
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "plan_exercises: ler os próprios" on public.plan_exercises
  for select to authenticated using (user_id = (select auth.uid()));
create policy "plan_exercises: criar os próprios" on public.plan_exercises
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "plan_exercises: atualizar os próprios" on public.plan_exercises
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "plan_exercises: apagar os próprios" on public.plan_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Guardar o questionário e o plano de uma só vez (tudo ou nada)
-- Corre com as permissões de quem chama (security invoker): a RLS continua a valer.
-- ---------------------------------------------------------------------------
create function public.save_onboarding(p_profile jsonb, p_plan jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_plan_id uuid;
  v_day jsonb;
  v_day_id uuid;
  v_ex jsonb;
  v_days integer;
  v_body boolean;
begin
  if v_uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  v_days := (p_profile ->> 'days_per_week')::integer;
  if v_days is null or v_days not between 2 and 6 then
    raise exception 'Dias por semana inválidos' using errcode = '22023';
  end if;
  if jsonb_typeof(p_plan -> 'days') is distinct from 'array'
     or jsonb_array_length(p_plan -> 'days') <> v_days then
    raise exception 'O plano tem de ter % dias', v_days using errcode = '22023';
  end if;

  v_body := coalesce((p_profile ->> 'body_consent')::boolean, false);

  update public.profiles set
    goal = p_profile ->> 'goal',
    level = p_profile ->> 'level',
    days_per_week = v_days,
    equipment = p_profile ->> 'equipment',
    session_minutes = (p_profile ->> 'session_minutes')::integer,
    age = case when v_body then (p_profile ->> 'age')::integer end,
    height_cm = case when v_body then (p_profile ->> 'height_cm')::integer end,
    weight_kg = case when v_body then (p_profile ->> 'weight_kg')::numeric end,
    sex = case when v_body then p_profile ->> 'sex' end,
    body_data_consent_at = case when v_body then now() end,
    onboarding_completed_at = now()
  where id = v_uid;

  if not found then
    raise exception 'Perfil não encontrado' using errcode = 'P0002';
  end if;

  update public.plans set is_active = false where user_id = v_uid and is_active;

  insert into public.plans (days_per_week) values (v_days) returning id into v_plan_id;

  for v_day in select value from jsonb_array_elements(p_plan -> 'days') loop
    insert into public.plan_days (plan_id, position, weekday, name, focus)
    values (
      v_plan_id,
      (v_day ->> 'position')::integer,
      (v_day ->> 'weekday')::integer,
      v_day ->> 'name',
      v_day ->> 'focus'
    )
    returning id into v_day_id;

    for v_ex in select value from jsonb_array_elements(v_day -> 'exercises') loop
      insert into public.plan_exercises
        (plan_day_id, position, exercise_key, sets, reps_min, reps_max, rest_seconds)
      values (
        v_day_id,
        (v_ex ->> 'position')::integer,
        v_ex ->> 'exercise_key',
        (v_ex ->> 'sets')::integer,
        (v_ex ->> 'reps_min')::integer,
        (v_ex ->> 'reps_max')::integer,
        (v_ex ->> 'rest_seconds')::integer
      );
    end loop;
  end loop;

  return v_plan_id;
end $$;

revoke execute on function public.save_onboarding(jsonb, jsonb) from public, anon;
grant execute on function public.save_onboarding(jsonb, jsonb) to authenticated;
