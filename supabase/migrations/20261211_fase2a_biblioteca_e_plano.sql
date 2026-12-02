-- ===========================================================================
-- Fase 2A do plano «No Excuses 2»: mais exercícios de ginásio na biblioteca e
-- adicionar/remover exercícios do plano (qualquer exercício, não só os próprios).
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

-- 1) Mais 22 exercícios na biblioteca (todos têm boneco no site).
insert into public.exercise_library
  (key, name_pt, muscle_group, movement, requires, min_level, is_compound, is_timed)
values
  ('supino-halteres', 'Supino plano com halteres', 'peito', 'empurrar-horizontal', 'ginasio', 'intermedio', true, false),
  ('crucifixo-halteres', 'Crucifixo com halteres', 'peito', 'isolamento', 'ginasio', 'intermedio', false, false),
  ('fundos-paralelas', 'Fundos nas paralelas', 'peito', 'empurrar-vertical', 'ginasio', 'intermedio', true, false),
  ('remada-t', 'Remada em T', 'costas', 'puxar-horizontal', 'ginasio', 'intermedio', true, false),
  ('puxada-fechada', 'Puxada com pega fechada', 'costas', 'puxar-vertical', 'ginasio', 'iniciante', true, false),
  ('pullover-halter', 'Pullover com haltere', 'costas', 'isolamento', 'halteres', 'intermedio', false, false),
  ('hiperextensoes', 'Hiperextensões', 'costas', 'isolamento', 'ginasio', 'iniciante', false, false),
  ('elevacoes-frontais', 'Elevações frontais com halteres', 'ombros', 'isolamento', 'halteres', 'iniciante', false, false),
  ('remada-alta', 'Remada alta com barra', 'ombros', 'isolamento', 'ginasio', 'intermedio', false, false),
  ('arnold-press', 'Arnold press', 'ombros', 'empurrar-vertical', 'halteres', 'intermedio', true, false),
  ('rosca-scott', 'Rosca scott', 'biceps', 'isolamento', 'ginasio', 'iniciante', false, false),
  ('rosca-concentrada', 'Rosca concentrada', 'biceps', 'isolamento', 'halteres', 'iniciante', false, false),
  ('skullcrusher', 'Extensão de tríceps deitado', 'triceps', 'isolamento', 'ginasio', 'intermedio', false, false),
  ('kickback-triceps', 'Kickback de tríceps', 'triceps', 'isolamento', 'halteres', 'iniciante', false, false),
  ('supino-fechado', 'Supino com pega fechada', 'triceps', 'empurrar-horizontal', 'ginasio', 'intermedio', true, false),
  ('agachamento-frontal', 'Agachamento frontal', 'quadriceps', 'agachar', 'ginasio', 'avancado', true, false),
  ('agachamento-sumo', 'Agachamento sumo', 'gluteos', 'agachar', 'halteres', 'iniciante', true, false),
  ('flexao-pernas-sentado', 'Flexão de pernas sentado', 'posterior', 'isolamento', 'ginasio', 'iniciante', false, false),
  ('gemeos-sentado', 'Gémeos sentado', 'gemeos', 'isolamento', 'ginasio', 'iniciante', false, false),
  ('abducao-ancas', 'Abdução de ancas na máquina', 'gluteos', 'isolamento', 'ginasio', 'iniciante', false, false),
  ('rolo-abdominal', 'Rolo abdominal', 'core', 'core', 'halteres', 'intermedio', false, false),
  ('elevacao-joelhos-suspenso', 'Elevação de joelhos suspenso', 'core', 'core', 'ginasio', 'intermedio', false, false)
on conflict (key) do nothing;

-- 2) Juntar um exercício da biblioteca ao fim de um dia do plano.
create function public.add_library_exercise(
  p_plan_day_id uuid,
  p_exercise_key text,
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

  if not exists (select 1 from public.exercise_library where key = p_exercise_key) then
    raise exception 'Exercício desconhecido' using errcode = '22023';
  end if;

  if exists (
    select 1 from public.plan_exercises where plan_day_id = p_plan_day_id and exercise_key = p_exercise_key
  ) then
    raise exception 'Este exercício já está neste dia' using errcode = '23505';
  end if;

  select count(*), coalesce(max(position), 0) + 1 into v_total, v_posicao
    from public.plan_exercises where plan_day_id = p_plan_day_id;
  if v_total >= 12 then
    raise exception 'Este dia já tem o máximo de 12 exercícios' using errcode = '54000';
  end if;
  -- Se o fim está ocupado (houve exercícios removidos), usa o primeiro lugar livre.
  if v_posicao > 12 then
    select min(p) into v_posicao from generate_series(1, 12) p
     where not exists (select 1 from public.plan_exercises where plan_day_id = p_plan_day_id and position = p);
  end if;

  insert into public.plan_exercises
    (plan_day_id, position, exercise_key, sets, reps_min, reps_max, rest_seconds)
  values (p_plan_day_id, v_posicao, p_exercise_key, p_sets, p_reps_min, p_reps_max, p_rest)
  returning id into v_id;

  return v_id;
end $$;

-- 3) Tirar qualquer exercício do plano. Cada dia fica sempre com pelo menos 1 exercício.
--    Num exercício próprio, o exercício só é apagado se nunca teve séries (o histórico mantém o nome).
create function public.remove_plan_exercise(p_plan_exercise_id uuid)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_dia uuid;
  v_proprio uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;

  select plan_day_id, user_exercise_id into v_dia, v_proprio
    from public.plan_exercises
   where id = p_plan_exercise_id and user_id = (select auth.uid());
  if v_dia is null then
    return false;
  end if;

  if (select count(*) from public.plan_exercises where plan_day_id = v_dia) <= 1 then
    raise exception 'Cada dia precisa de pelo menos 1 exercício' using errcode = '23514';
  end if;

  delete from public.plan_exercises
   where id = p_plan_exercise_id and user_id = (select auth.uid());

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
  return true;
end $$;

revoke execute on function public.add_library_exercise(uuid, text, integer, integer, integer, integer) from public, anon;
revoke execute on function public.remove_plan_exercise(uuid) from public, anon;
grant execute on function public.add_library_exercise(uuid, text, integer, integer, integer, integer) to authenticated;
grant execute on function public.remove_plan_exercise(uuid) to authenticated;
