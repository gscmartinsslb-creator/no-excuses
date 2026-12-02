-- ===========================================================================
-- Fase 2 (sugestão de carga): todas as séries da última vez que cada exercício
-- foi treinado antes de uma data. A função exercise_history só traz a MELHOR
-- série de cada treino; a dupla progressão precisa de todas.
-- security invoker: a RLS continua a valer (cada pessoa só vê as suas).
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================
create function public.last_sets(p_keys text[], p_before date)
returns table (exercise_key text, workout_date date, set_number integer, reps integer, weight_kg numeric)
language sql
stable
set search_path = ''
as $$
  with ultimo as (
    select l.exercise_key, max(w.workout_date) as data
      from public.exercise_logs l
      join public.workouts w on w.id = l.workout_id
     where l.user_id = (select auth.uid())
       and w.user_id = (select auth.uid())
       and l.exercise_key = any (p_keys)
       and w.workout_date < p_before
     group by l.exercise_key
  )
  select l.exercise_key, w.workout_date, l.set_number, l.reps, l.weight_kg
    from ultimo u
    join public.workouts w on w.workout_date = u.data and w.user_id = (select auth.uid())
    join public.exercise_logs l on l.workout_id = w.id and l.exercise_key = u.exercise_key
   where l.user_id = (select auth.uid())
   order by l.exercise_key, l.set_number
   limit 300
$$;

revoke execute on function public.last_sets(text[], date) from public, anon;
grant execute on function public.last_sets(text[], date) to authenticated;
