-- ===========================================================================
-- Fase 2 (editar o plano): mudar séries/repetições/descanso, trocar um exercício
-- por outro da biblioteca e reordenar os exercícios de um dia.
-- Todas security invoker: a RLS e as permissões por coluna continuam a valer.
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

-- Para reordenar numa só instrução, a unicidade (dia, posição) só é verificada no fim.
alter table public.plan_exercises drop constraint plan_exercises_plan_day_id_position_key;
alter table public.plan_exercises
  add constraint plan_exercises_plan_day_id_position_key unique (plan_day_id, position) deferrable initially deferred;

-- 1) Mudar séries, repetições (ou segundos) e descanso de um exercício do plano.
create function public.update_plan_exercise(
  p_plan_exercise_id uuid,
  p_sets integer,
  p_reps_min integer,
  p_reps_max integer,
  p_rest integer
)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_linhas integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  update public.plan_exercises
     set sets = p_sets, reps_min = p_reps_min, reps_max = p_reps_max, rest_seconds = p_rest
   where id = p_plan_exercise_id and user_id = (select auth.uid());
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end $$;

-- 2) Trocar um exercício do plano por outro da biblioteca (fica no mesmo lugar do dia).
--    Se era um exercício próprio sem séries registadas, apaga-o (o histórico mantém o que já existe).
create function public.swap_plan_exercise(
  p_plan_exercise_id uuid,
  p_new_key text,
  p_sets integer,
  p_reps_min integer,
  p_reps_max integer,
  p_rest integer
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_dia uuid;
  v_posicao integer;
  v_proprio uuid;
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  select plan_day_id, position, user_exercise_id into v_dia, v_posicao, v_proprio
    from public.plan_exercises
   where id = p_plan_exercise_id and user_id = (select auth.uid());
  if v_dia is null then
    raise exception 'Exercício do plano inválido' using errcode = '22023';
  end if;

  if not exists (select 1 from public.exercise_library where key = p_new_key) then
    raise exception 'Exercício desconhecido' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.plan_exercises
     where plan_day_id = v_dia and exercise_key = p_new_key and id <> p_plan_exercise_id
  ) then
    raise exception 'Este exercício já está neste dia' using errcode = '23505';
  end if;

  delete from public.plan_exercises
   where id = p_plan_exercise_id and user_id = (select auth.uid());

  insert into public.plan_exercises
    (plan_day_id, position, exercise_key, sets, reps_min, reps_max, rest_seconds)
  values (v_dia, v_posicao, p_new_key, p_sets, p_reps_min, p_reps_max, p_rest)
  returning id into v_id;

  if v_proprio is not null then
    delete from public.user_exercises ue
     where ue.id = v_proprio
       and ue.user_id = (select auth.uid())
       and not exists (
         select 1 from public.exercise_logs l
          where l.user_id = (select auth.uid()) and l.exercise_key = 'u:' || ue.id::text
       )
       and not exists (select 1 from public.plan_exercises pe where pe.user_exercise_id = ue.id);
  end if;

  return v_id;
end $$;

-- 3) Reordenar: recebe TODOS os exercícios do dia pela ordem nova (nem mais, nem menos).
create function public.reorder_plan_exercises(p_plan_day_id uuid, p_ids uuid[])
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_total integer;
  v_iguais integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  if not exists (
    select 1 from public.plan_days where id = p_plan_day_id and user_id = (select auth.uid())
  ) then
    raise exception 'Dia de treino inválido' using errcode = '22023';
  end if;

  select count(*) into v_total from public.plan_exercises
   where plan_day_id = p_plan_day_id and user_id = (select auth.uid());
  select count(*) into v_iguais from public.plan_exercises
   where plan_day_id = p_plan_day_id and user_id = (select auth.uid()) and id = any (p_ids);

  if p_ids is null
     or coalesce(array_length(p_ids, 1), 0) <> v_total
     or v_iguais <> v_total
     or (select count(distinct x) from unnest(p_ids) x) <> v_total then
    raise exception 'A lista de exercícios não corresponde ao dia' using errcode = '22023';
  end if;

  update public.plan_exercises pe
     set position = t.ordem
    from unnest(p_ids) with ordinality as t(id, ordem)
   where pe.id = t.id and pe.user_id = (select auth.uid());
  return true;
end $$;

revoke execute on function public.update_plan_exercise(uuid, integer, integer, integer, integer) from public, anon;
revoke execute on function public.swap_plan_exercise(uuid, text, integer, integer, integer, integer) from public, anon;
revoke execute on function public.reorder_plan_exercises(uuid, uuid[]) from public, anon;
grant execute on function public.update_plan_exercise(uuid, integer, integer, integer, integer) to authenticated;
grant execute on function public.swap_plan_exercise(uuid, text, integer, integer, integer, integer) to authenticated;
grant execute on function public.reorder_plan_exercises(uuid, uuid[]) to authenticated;
