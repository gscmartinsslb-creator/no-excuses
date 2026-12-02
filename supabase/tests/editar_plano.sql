-- ===========================================================================
-- Teste da Fase 2: editar o plano (mudar valores, trocar exercício, reordenar).
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- Termina SEMPRE com um erro de propósito para reverter tudo; a mensagem é o relatório.
-- Todas as linhas devem começar por "OK". "FALHOU" significa um problema a corrigir.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  pid uuid;
  dia_a uuid;
  dia_b uuid;
  pe_ag uuid;
  pe_sp uuid;
  pe_pr uuid;
  pe_novo uuid;
  pe_b uuid;
  pe_prop uuid;
  pe_prop2 uuid;
  ex1 uuid;
  ex2 uuid;
  v_bool boolean;
  v_pos integer;
  v_key text;
  v_sets integer;
  ids uuid[];
  plano_ok jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"A","focus":"x","exercises":[
      {"position":1,"exercise_key":"agachamento-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":2,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":3,"exercise_key":"prancha","sets":3,"reps_min":30,"reps_max":45,"rest_seconds":45}]},
    {"position":2,"weekday":4,"name":"B","focus":"x","exercises":[
      {"position":1,"exercise_key":"hip-thrust","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
  perfil_ok jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  select id into dia_a from public.plan_days where plan_id = pid and position = 1;
  select id into pe_ag from public.plan_exercises where plan_day_id = dia_a and exercise_key = 'agachamento-barra';
  select id into pe_sp from public.plan_exercises where plan_day_id = dia_a and exercise_key = 'supino-plano';
  select id into pe_pr from public.plan_exercises where plan_day_id = dia_a and exercise_key = 'prancha';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  select id into dia_b from public.plan_days where plan_id = pid and position = 1;
  select id into pe_b from public.plan_exercises where plan_day_id = dia_b and exercise_key = 'supino-plano';
  reset role;

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- update_plan_exercise
  select public.update_plan_exercise(pe_sp, 5, 4, 6, 120) into v_bool;
  select sets into v_sets from public.plan_exercises where id = pe_sp;
  r := r || case when v_bool and v_sets = 5 then 'OK     A muda series, repeticoes e descanso' else 'FALHOU update' end || E'\n';
  select count(*) into n from public.plan_exercises where id = pe_sp and reps_min = 4 and reps_max = 6 and rest_seconds = 120;
  r := r || case when n = 1 then 'OK     os valores novos ficam guardados' else 'FALHOU valores' end || E'\n';
  select public.update_plan_exercise(gen_random_uuid(), 3, 8, 10, 60) into v_bool;
  r := r || case when v_bool = false then 'OK     mudar o que nao existe devolve falso' else 'FALHOU update inexistente' end || E'\n';
  begin perform public.update_plan_exercise(pe_sp, 3, 12, 8, 60);
    r := r || E'FALHOU minimo maior que o maximo aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     repeticoes minimas maiores que as maximas recusadas\n'; end;
  begin perform public.update_plan_exercise(pe_sp, 11, 8, 10, 60);
    r := r || E'FALHOU 11 series aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     mais de 10 series recusadas\n'; end;
  begin perform public.update_plan_exercise(pe_sp, 3, 8, 10, 601);
    r := r || E'FALHOU descanso de 601 s aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     descanso acima de 600 s recusado\n'; end;

  -- swap_plan_exercise
  select public.swap_plan_exercise(pe_sp, 'supino-halteres', 3, 8, 12, 75) into pe_novo;
  select exercise_key, position into v_key, v_pos from public.plan_exercises where id = pe_novo;
  r := r || case when v_key = 'supino-halteres' and v_pos = 2 then 'OK     trocar mantem o lugar do exercicio (posicao 2)' else 'FALHOU troca: ' || coalesce(v_key, 'null') || ' ' || coalesce(v_pos::text, 'null') end || E'\n';
  select count(*) into n from public.plan_exercises where id = pe_sp;
  r := r || case when n = 0 then 'OK     o exercicio antigo saiu do plano' else 'FALHOU antigo ficou' end || E'\n';
  select sets into v_sets from public.plan_exercises where id = pe_novo;
  r := r || case when v_sets = 3 then 'OK     a troca usa os valores escolhidos' else 'FALHOU valores da troca' end || E'\n';
  begin perform public.swap_plan_exercise(pe_novo, 'prancha', 3, 8, 12, 60);
    r := r || E'FALHOU troca por um que ja esta no dia aceite\n';
  exception when sqlstate '23505' then r := r || E'OK     nao troca por um exercicio que ja esta no dia\n'; end;
  select public.swap_plan_exercise(pe_novo, 'supino-halteres', 4, 8, 12, 75) into pe_novo;
  r := r || case when pe_novo is not null then 'OK     trocar por si proprio e permitido (so muda os valores)' else 'FALHOU troca por si proprio' end || E'\n';
  begin perform public.swap_plan_exercise(pe_novo, 'nao-existe', 3, 8, 12, 60);
    r := r || E'FALHOU exercicio desconhecido aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     exercicio desconhecido recusado\n'; end;
  begin perform public.swap_plan_exercise(pe_b, 'rosca-scott', 3, 8, 12, 60);
    r := r || E'FALHOU A trocou no plano de B\n';
  exception when sqlstate '22023' then r := r || E'OK     A nao consegue trocar no plano de B\n'; end;
  begin perform public.swap_plan_exercise(pe_novo, 'rosca-scott', 0, 8, 12, 60);
    r := r || E'FALHOU 0 series aceites na troca\n';
  exception when sqlstate '23514' then r := r || E'OK     troca com 0 series recusada (e nada muda)\n'; end;
  select count(*) into n from public.plan_exercises where id = pe_novo;
  r := r || case when n = 1 then 'OK     a troca recusada nao apagou o exercicio' else 'FALHOU troca recusada apagou' end || E'\n';

  -- Trocar um exercicio proprio: sem series apaga-se, com series fica
  select public.add_custom_exercise(dia_a, 'Remada no TRX', 'costas', false, 3, 8, 12, 60, null) into ex1;
  select id into pe_prop from public.plan_exercises where user_exercise_id = ex1;
  perform public.swap_plan_exercise(pe_prop, 'remada-t', 3, 8, 10, 90);
  select count(*) into n from public.user_exercises where id = ex1;
  r := r || case when n = 0 then 'OK     exercicio proprio sem series e apagado ao ser trocado' else 'FALHOU proprio sem series' end || E'\n';
  select public.add_custom_exercise(dia_a, 'Prancha com peso', 'core', true, 3, 30, 45, 45, null) into ex2;
  perform public.log_set(current_date, 'u:' || ex2::text, 1, 30, 0, 'A');
  select id into pe_prop2 from public.plan_exercises where user_exercise_id = ex2;
  perform public.swap_plan_exercise(pe_prop2, 'rolo-abdominal', 3, 8, 12, 60);
  select count(*) into n from public.user_exercises where id = ex2;
  r := r || case when n = 1 then 'OK     exercicio proprio com series fica guardado (historico)' else 'FALHOU proprio com series' end || E'\n';

  -- reorder_plan_exercises
  select array_agg(id order by position desc) into ids from public.plan_exercises where plan_day_id = dia_a;
  select count(*) into n from public.plan_exercises where plan_day_id = dia_a;
  select public.reorder_plan_exercises(dia_a, ids) into v_bool;
  select count(*) into n from (
    select id, row_number() over (order by position) as ordem from public.plan_exercises where plan_day_id = dia_a
  ) x where id = ids[ordem];
  select count(*) into v_pos from public.plan_exercises where plan_day_id = dia_a;
  r := r || case when v_bool and n = v_pos then 'OK     reordenar poe os exercicios pela ordem pedida' else 'FALHOU reordenar: ' || n || '/' || v_pos end || E'\n';
  select count(*) into n from public.plan_exercises where plan_day_id = dia_a and position = 1;
  r := r || case when n = 1 then 'OK     cada lugar tem um so exercicio' else 'FALHOU lugares' end || E'\n';

  begin perform public.reorder_plan_exercises(dia_a, ids[1:2]);
    r := r || E'FALHOU lista incompleta aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     lista incompleta recusada\n'; end;
  begin perform public.reorder_plan_exercises(dia_a, ids || ids[1]);
    r := r || E'FALHOU lista com repetidos aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     lista com exercicios repetidos ou a mais recusada\n'; end;
  begin perform public.reorder_plan_exercises(dia_a, array[gen_random_uuid(), gen_random_uuid(), gen_random_uuid()]);
    r := r || E'FALHOU ids desconhecidos aceites\n';
  exception when sqlstate '22023' then r := r || E'OK     ids que nao sao do dia recusados\n'; end;
  begin perform public.reorder_plan_exercises(gen_random_uuid(), ids);
    r := r || E'FALHOU dia inexistente aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     dia inexistente recusado\n'; end;
  begin perform public.reorder_plan_exercises(dia_a, null);
    r := r || E'FALHOU lista nula aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     lista nula recusada\n'; end;
  reset role;

  -- ===== UTILIZADOR B (nao mexe no plano de A) =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.update_plan_exercise(pe_ag, 1, 1, 1, 0) into v_bool;
  r := r || case when v_bool = false then 'OK     B nao consegue mudar valores no plano de A' else 'FALHOU B mudou valores de A' end || E'\n';
  begin perform public.reorder_plan_exercises(dia_a, ids);
    r := r || E'FALHOU B reordenou o dia de A\n';
  exception when sqlstate '22023' then r := r || E'OK     B nao consegue reordenar o dia de A\n'; end;
  begin perform public.swap_plan_exercise(pe_ag, 'rosca-scott', 3, 8, 12, 60);
    r := r || E'FALHOU B trocou no plano de A\n';
  exception when sqlstate '22023' then r := r || E'OK     B nao consegue trocar no plano de A\n'; end;
  reset role;
  select sets into v_sets from public.plan_exercises where id = pe_ag;
  r := r || case when v_sets = 4 then 'OK     o plano de A ficou intacto' else 'FALHOU plano de A alterado' end || E'\n';

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.update_plan_exercise(pe_ag, 3, 8, 10, 60);
    r := r || E'FALHOU visitante mudou valores\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode mudar valores\n'; end;
  begin perform public.swap_plan_exercise(pe_ag, 'rosca-scott', 3, 8, 12, 60);
    r := r || E'FALHOU visitante trocou exercicio\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode trocar exercicios\n'; end;
  begin perform public.reorder_plan_exercises(dia_a, ids);
    r := r || E'FALHOU visitante reordenou\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode reordenar\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
