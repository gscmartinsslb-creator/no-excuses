-- ===========================================================================
-- Fase 4A: registo de treinos e séries, resumo e histórico
-- Todas as funções correm com as permissões de quem chama (security invoker),
-- por isso a RLS continua a valer: cada pessoa só mexe nos seus dados.
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

-- Marca o treino de um dia (o botão "Fui ao ginásio"). Repetir não duplica.
create function public.mark_workout(p_date date, p_plan_day text default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_date is null or p_date < current_date - 7 or p_date > current_date + 1 then
    raise exception 'Data de treino inválida' using errcode = '22023';
  end if;

  insert into public.workouts (workout_date, plan_day)
  values (p_date, left(p_plan_day, 60))
  on conflict (user_id, workout_date) do nothing;

  select id into v_id from public.workouts
   where user_id = (select auth.uid()) and workout_date = p_date;
  return v_id;
end $$;

-- Desfaz o treino de um dia, mas só se ainda não tiver séries registadas.
create function public.undo_workout(p_date date)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_apagados integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  delete from public.workouts w
   where w.user_id = (select auth.uid())
     and w.workout_date = p_date
     and not exists (select 1 from public.exercise_logs l where l.workout_id = w.id);
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

-- Regista (ou corrige) uma série. Cria o treino do dia se ainda não existir.
create function public.log_set(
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
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_date is null or p_date < current_date - 7 or p_date > current_date + 1 then
    raise exception 'Data de treino inválida' using errcode = '22023';
  end if;
  if not exists (select 1 from public.exercise_library where key = p_exercise_key) then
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

-- Apaga uma série registada.
create function public.delete_set(p_date date, p_exercise_key text, p_set_number integer)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_apagados integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  delete from public.exercise_logs l
   using public.workouts w
   where l.workout_id = w.id
     and w.user_id = (select auth.uid())
     and w.workout_date = p_date
     and l.exercise_key = p_exercise_key
     and l.set_number = p_set_number;
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

-- As séries registadas num dia (para preencher o ecrã de treino).
create function public.day_logs(p_date date)
returns table (exercise_key text, set_number integer, reps integer, weight_kg numeric)
language sql
stable
set search_path = ''
as $$
  select l.exercise_key, l.set_number::integer, l.reps, l.weight_kg
    from public.exercise_logs l
    join public.workouts w on w.id = l.workout_id
   where w.user_id = (select auth.uid())
     and l.user_id = (select auth.uid())
     and w.workout_date = p_date
   order by l.exercise_key, l.set_number
$$;

-- Um resumo por treino: usado para o streak, a meta da semana e o XP.
create function public.workout_summary()
returns table (workout_date date, plan_day text, exercises integer, sets integer)
language sql
stable
set search_path = ''
as $$
  select w.workout_date,
         w.plan_day,
         count(distinct l.exercise_key)::integer as exercises,
         count(l.id)::integer as sets
    from public.workouts w
    left join public.exercise_logs l on l.workout_id = w.id
   where w.user_id = (select auth.uid())
   group by w.id, w.workout_date, w.plan_day
   order by w.workout_date desc
   limit 1000
$$;

-- A melhor série de cada treino, por exercício (para "última vez" e o gráfico de progressão).
create function public.exercise_history(p_keys text[], p_limit integer default 12)
returns table (exercise_key text, workout_date date, best_weight numeric, best_reps integer)
language sql
stable
set search_path = ''
as $$
  with melhores as (
    select l.exercise_key, w.workout_date, l.weight_kg, l.reps,
           row_number() over (
             partition by l.exercise_key, w.id
             order by l.weight_kg desc, l.reps desc
           ) as ordem_na_serie
      from public.exercise_logs l
      join public.workouts w on w.id = l.workout_id
     where l.user_id = (select auth.uid())
       and w.user_id = (select auth.uid())
       and l.exercise_key = any (p_keys)
  ), por_data as (
    select exercise_key, workout_date, weight_kg, reps,
           row_number() over (partition by exercise_key order by workout_date desc) as recente
      from melhores
     where ordem_na_serie = 1
  )
  select exercise_key, workout_date, weight_kg, reps
    from por_data
   where recente <= greatest(1, least(coalesce(p_limit, 12), 52))
   order by exercise_key, workout_date
$$;

-- Só quem tem sessão pode chamar estas funções.
revoke execute on function public.mark_workout(date, text) from public, anon;
revoke execute on function public.undo_workout(date) from public, anon;
revoke execute on function public.log_set(date, text, integer, integer, numeric, text) from public, anon;
revoke execute on function public.delete_set(date, text, integer) from public, anon;
revoke execute on function public.day_logs(date) from public, anon;
revoke execute on function public.workout_summary() from public, anon;
revoke execute on function public.exercise_history(text[], integer) from public, anon;

grant execute on function public.mark_workout(date, text) to authenticated;
grant execute on function public.undo_workout(date) to authenticated;
grant execute on function public.log_set(date, text, integer, integer, numeric, text) to authenticated;
grant execute on function public.delete_set(date, text, integer) to authenticated;
grant execute on function public.day_logs(date) to authenticated;
grant execute on function public.workout_summary() to authenticated;
grant execute on function public.exercise_history(text[], integer) to authenticated;
