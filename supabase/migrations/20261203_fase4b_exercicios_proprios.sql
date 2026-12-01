-- ===========================================================================
-- Fase 4B: exercícios próprios (criados pelo utilizador e adicionados a um dia do plano)
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

create table public.user_exercises (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 2 and 60),
  muscle_group text not null check (muscle_group in
    ('peito', 'costas', 'ombros', 'biceps', 'triceps', 'quadriceps', 'posterior', 'gluteos', 'gemeos', 'core')),
  is_timed boolean not null default false,
  -- Só se aceitam vídeos incorporados do YouTube.
  video_url text check (video_url is null or video_url ~ '^https://(www\.)?youtube(-nocookie)?\.com/embed/[A-Za-z0-9_-]{11}$'),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index user_exercises_user_id_idx on public.user_exercises (user_id);
alter table public.user_exercises enable row level security;

revoke all on public.user_exercises from anon, authenticated;
grant select, insert, delete on public.user_exercises to authenticated;

create policy "user_exercises: ler os próprios" on public.user_exercises
  for select to authenticated using (user_id = (select auth.uid()));
create policy "user_exercises: criar os próprios" on public.user_exercises
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "user_exercises: apagar os próprios" on public.user_exercises
  for delete to authenticated using (user_id = (select auth.uid()));

-- Uma linha do plano passa a ser OU um exercício da biblioteca OU um exercício próprio.
alter table public.plan_exercises alter column exercise_key drop not null;
alter table public.plan_exercises add column user_exercise_id uuid;
alter table public.plan_exercises
  add constraint plan_exercises_user_exercise_fk
    foreign key (user_exercise_id, user_id) references public.user_exercises (id, user_id) on delete cascade;
alter table public.plan_exercises
  add constraint plan_exercises_exactly_one_exercise
    check ((exercise_key is not null) <> (user_exercise_id is not null));
alter table public.plan_exercises
  add constraint plan_exercises_day_user_exercise_unique unique (plan_day_id, user_exercise_id);
create index plan_exercises_user_exercise_idx on public.plan_exercises (user_exercise_id, user_id);

-- ---------------------------------------------------------------------------
-- Criar um exercício próprio e juntá-lo ao fim de um dia do plano (tudo ou nada).
-- ---------------------------------------------------------------------------
create function public.add_custom_exercise(
  p_plan_day_id uuid,
  p_name text,
  p_group text,
  p_timed boolean,
  p_sets integer,
  p_reps_min integer,
  p_reps_max integer,
  p_rest integer,
  p_video text default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
  v_posicao integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.plan_days where id = p_plan_day_id and user_id = (select auth.uid())
  ) then
    raise exception 'Dia de treino inválido' using errcode = '22023';
  end if;

  if (select count(*) from public.user_exercises where user_id = (select auth.uid())) >= 30 then
    raise exception 'Atingiste o limite de 30 exercícios próprios' using errcode = '54000';
  end if;

  select coalesce(max(position), 0) + 1 into v_posicao
    from public.plan_exercises where plan_day_id = p_plan_day_id;
  if v_posicao > 12 then
    raise exception 'Este dia já tem o máximo de 12 exercícios' using errcode = '54000';
  end if;

  insert into public.user_exercises (name, muscle_group, is_timed, video_url)
  values (btrim(p_name), p_group, coalesce(p_timed, false), nullif(btrim(coalesce(p_video, '')), ''))
  returning id into v_id;

  insert into public.plan_exercises
    (plan_day_id, position, user_exercise_id, sets, reps_min, reps_max, rest_seconds)
  values (p_plan_day_id, v_posicao, v_id, p_sets, p_reps_min, p_reps_max, p_rest);

  return v_id;
end $$;

-- ---------------------------------------------------------------------------
-- Tirar um exercício próprio do plano. O exercício só é apagado se nunca teve séries registadas
-- (se teve, fica guardado para o histórico continuar a ter nome).
-- ---------------------------------------------------------------------------
create function public.remove_custom_exercise(p_plan_exercise_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_exercicio uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  delete from public.plan_exercises
   where id = p_plan_exercise_id
     and user_id = (select auth.uid())
     and user_exercise_id is not null
  returning user_exercise_id into v_exercicio;

  if v_exercicio is null then
    return false;
  end if;

  delete from public.user_exercises ue
   where ue.id = v_exercicio
     and ue.user_id = (select auth.uid())
     and not exists (
       select 1 from public.exercise_logs l
        where l.user_id = (select auth.uid()) and l.exercise_key = 'u:' || ue.id::text
     )
     and not exists (select 1 from public.plan_exercises pe where pe.user_exercise_id = ue.id);
  return true;
end $$;

-- ---------------------------------------------------------------------------
-- log_set passa a aceitar também exercícios próprios (chave "u:<id>").
-- ---------------------------------------------------------------------------
create or replace function public.log_set(
  p_date date,
  p_exercise_key text,
  p_set_number integer,
  p_reps integer,
  p_weight_kg numeric,
  p_plan_day text default null
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_workout uuid;
  v_valido boolean;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_date is null or p_date < current_date - 7 or p_date > current_date + 1 then
    raise exception 'Data de treino inválida' using errcode = '22023';
  end if;

  if p_exercise_key ~ '^u:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    select exists (
      select 1 from public.user_exercises
       where id = substr(p_exercise_key, 3)::uuid and user_id = (select auth.uid())
    ) into v_valido;
  else
    select exists (select 1 from public.exercise_library where key = p_exercise_key) into v_valido;
  end if;
  if not v_valido then
    raise exception 'Exercício desconhecido' using errcode = '22023';
  end if;

  insert into public.workouts (workout_date, plan_day)
  values (p_date, left(p_plan_day, 60))
  on conflict (user_id, workout_date) do nothing;

  select id into v_workout from public.workouts
   where user_id = (select auth.uid()) and workout_date = p_date;

  insert into public.exercise_logs (workout_id, exercise_key, set_number, reps, weight_kg)
  values (v_workout, p_exercise_key, p_set_number, p_reps, p_weight_kg)
  on conflict (workout_id, exercise_key, set_number)
  do update set reps = excluded.reps, weight_kg = excluded.weight_kg;
end $$;

revoke execute on function public.add_custom_exercise(uuid, text, text, boolean, integer, integer, integer, integer, text) from public, anon;
revoke execute on function public.remove_custom_exercise(uuid) from public, anon;
grant execute on function public.add_custom_exercise(uuid, text, text, boolean, integer, integer, integer, integer, text) to authenticated;
grant execute on function public.remove_custom_exercise(uuid) to authenticated;
