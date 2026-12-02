-- ===========================================================================
-- Fase 2A (correção): «criar exercício meu» também reaproveita o primeiro lugar
-- livre do dia (como add_library_exercise), porque agora há exercícios removíveis.
-- Antes só contava «maior posição + 1» e recusava um dia com buracos.
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================
create or replace function public.add_custom_exercise(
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
  v_total integer;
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

  select count(*), coalesce(max(position), 0) + 1 into v_total, v_posicao
    from public.plan_exercises where plan_day_id = p_plan_day_id;
  if v_total >= 12 then
    raise exception 'Este dia já tem o máximo de 12 exercícios' using errcode = '54000';
  end if;
  if v_posicao > 12 then
    select min(p) into v_posicao from generate_series(1, 12) p
     where not exists (select 1 from public.plan_exercises where plan_day_id = p_plan_day_id and position = p);
  end if;

  insert into public.user_exercises (name, muscle_group, is_timed, video_url)
  values (btrim(p_name), p_group, coalesce(p_timed, false), nullif(btrim(coalesce(p_video, '')), ''))
  returning id into v_id;

  insert into public.plan_exercises
    (plan_day_id, position, user_exercise_id, sets, reps_min, reps_max, rest_seconds)
  values (p_plan_day_id, v_posicao, v_id, p_sets, p_reps_min, p_reps_max, p_rest);

  return v_id;
end $$;
