-- ===========================================================================
-- Teste da Fase 2A: mais exercícios na biblioteca e adicionar/remover exercícios do plano.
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
  pe1 uuid;
  pe_sup uuid;
  pe_pro uuid;
  pe_pro2 uuid;
  ex1 uuid;
  ex2 uuid;
  novo uuid;
  v_bool boolean;
  v_pos integer;
  chave text;
  plano_ok jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"A","focus":"x","exercises":[
      {"position":1,"exercise_key":"agachamento-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":2,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":3,"exercise_key":"prancha","sets":3,"reps_min":30,"reps_max":45,"rest_seconds":45}]},
    {"position":2,"weekday":4,"name":"B","focus":"x","exercises":[
      {"position":1,"exercise_key":"hip-thrust","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
  perfil_ok jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
  extras text[] := array['supino-halteres','crucifixo-halteres','fundos-paralelas','puxada-fechada',
                         'pullover-halter','hiperextensoes','elevacoes-frontais','remada-alta'];
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- Biblioteca
  select count(*) into n from public.exercise_library
   where key in ('supino-halteres','crucifixo-halteres','fundos-paralelas','remada-t','puxada-fechada','pullover-halter',
                 'hiperextensoes','elevacoes-frontais','remada-alta','arnold-press','rosca-scott','rosca-concentrada',
                 'skullcrusher','kickback-triceps','supino-fechado','agachamento-frontal','agachamento-sumo',
                 'flexao-pernas-sentado','gemeos-sentado','abducao-ancas','rolo-abdominal','elevacao-joelhos-suspenso');
  r := r || case when n = 22 then 'OK     os 22 exercicios novos estao na biblioteca' else 'FALHOU biblioteca: ' || n end || E'\n';
  select count(*) into n from public.exercise_library;
  r := r || case when n >= 85 then 'OK     a biblioteca tem pelo menos 85 exercicios' else 'FALHOU total: ' || n end || E'\n';

  -- Planos de A e de B
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  select id into dia_a from public.plan_days where plan_id = pid and position = 1;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  select id into dia_b from public.plan_days where plan_id = pid and position = 1;
  reset role;

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select public.add_library_exercise(dia_a, 'remada-t', 3, 8, 10, 90) into pe1;
  r := r || case when pe1 is not null then 'OK     A junta um exercicio da biblioteca ao treino' else 'FALHOU adicionar' end || E'\n';
  select position into v_pos from public.plan_exercises where id = pe1;
  r := r || case when v_pos = 4 then 'OK     entra no fim do dia (posicao 4)' else 'FALHOU posicao: ' || coalesce(v_pos::text, 'null') end || E'\n';

  begin perform public.add_library_exercise(dia_a, 'remada-t', 3, 8, 10, 90);
    r := r || E'FALHOU exercicio repetido aceite\n';
  exception when sqlstate '23505' then r := r || E'OK     o mesmo exercicio nao entra duas vezes no dia\n'; end;
  begin perform public.add_library_exercise(dia_a, 'nao-existe', 3, 8, 10, 90);
    r := r || E'FALHOU exercicio desconhecido aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     exercicio desconhecido recusado\n'; end;
  begin perform public.add_library_exercise(dia_b, 'rosca-scott', 3, 8, 10, 90);
    r := r || E'FALHOU A escreveu no dia de B\n';
  exception when sqlstate '22023' then r := r || E'OK     A nao consegue acrescentar ao dia de B\n'; end;
  begin perform public.add_library_exercise(gen_random_uuid(), 'rosca-scott', 3, 8, 10, 90);
    r := r || E'FALHOU dia inexistente aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     dia inexistente recusado\n'; end;
  begin perform public.add_library_exercise(dia_a, 'rosca-scott', 0, 8, 10, 90);
    r := r || E'FALHOU 0 series aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     0 series recusadas\n'; end;
  begin perform public.add_library_exercise(dia_a, 'rosca-scott', 3, 12, 8, 90);
    r := r || E'FALHOU minimo maior que o maximo aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     repeticoes minimas maiores que as maximas recusadas\n'; end;
  begin perform public.add_library_exercise(dia_a, 'rosca-scott', 3, 8, 10, 601);
    r := r || E'FALHOU descanso de 601 s aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     descanso acima de 600 s recusado\n'; end;

  -- Encher o dia até 12 (já tem 4)
  foreach chave in array extras loop
    perform public.add_library_exercise(dia_a, chave, 3, 8, 12, 60);
  end loop;
  select count(*) into n from public.plan_exercises where plan_day_id = dia_a;
  r := r || case when n = 12 then 'OK     o dia chega a 12 exercicios' else 'FALHOU contagem: ' || n end || E'\n';
  begin perform public.add_library_exercise(dia_a, 'arnold-press', 3, 8, 12, 60);
    r := r || E'FALHOU o 13.o exercicio foi aceite\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 12 exercicios por dia\n'; end;

  -- Remover um exercicio da biblioteca que ja tem series: o historico fica
  select id into pe_sup from public.plan_exercises where plan_day_id = dia_a and exercise_key = 'supino-plano';
  perform public.log_set(current_date, 'supino-plano', 1, 8, 60, 'A');
  select public.remove_plan_exercise(pe_sup) into v_bool;
  select count(*) into n from public.plan_exercises where id = pe_sup;
  r := r || case when v_bool and n = 0 then 'OK     A tira um exercicio do treino' else 'FALHOU remover' end || E'\n';
  select count(*) into n from public.exercise_logs where exercise_key = 'supino-plano';
  r := r || case when n = 1 then 'OK     as series ja registadas ficam no historico' else 'FALHOU historico perdido: ' || n end || E'\n';

  -- Com um lugar livre no meio, o novo exercicio ocupa-o (o fim ja esta ocupado)
  select public.add_library_exercise(dia_a, 'arnold-press', 3, 8, 12, 60) into novo;
  select position into v_pos from public.plan_exercises where id = novo;
  r := r || case when v_pos = 2 then 'OK     o lugar livre e reaproveitado (posicao 2)' else 'FALHOU lugar livre: ' || coalesce(v_pos::text, 'null') end || E'\n';

  -- Remover o que nao existe ou e de outra pessoa
  select public.remove_plan_exercise(gen_random_uuid()) into v_bool;
  r := r || case when v_bool = false then 'OK     remover o que nao existe devolve falso' else 'FALHOU remover inexistente' end || E'\n';

  -- Exercicios proprios: sem series apaga-se, com series fica (o dia esta cheio: abre-se um lugar)
  perform public.remove_plan_exercise(novo);
  select public.add_custom_exercise(dia_a, 'Remada no TRX', 'costas', false, 3, 8, 12, 60, null) into ex1;
  select count(*) into n from public.plan_exercises where plan_day_id = dia_a;
  r := r || case when n = 12 then 'OK     (dia cheio outra vez com o proprio)' else 'FALHOU contagem com proprio: ' || n end || E'\n';
  select id into pe_pro from public.plan_exercises where user_exercise_id = ex1;
  select public.remove_plan_exercise(pe_pro) into v_bool;
  select count(*) into n from public.user_exercises where id = ex1;
  r := r || case when v_bool and n = 0 then 'OK     exercicio proprio sem series e apagado ao sair do plano' else 'FALHOU proprio sem series' end || E'\n';

  select public.add_custom_exercise(dia_a, 'Prancha com peso', 'core', true, 3, 30, 45, 45, null) into ex2;
  perform public.log_set(current_date, 'u:' || ex2::text, 1, 30, 0, 'A');
  select id into pe_pro2 from public.plan_exercises where user_exercise_id = ex2;
  select public.remove_plan_exercise(pe_pro2) into v_bool;
  select count(*) into n from public.user_exercises where id = ex2;
  r := r || case when v_bool and n = 1 then 'OK     exercicio proprio com series fica guardado (historico)' else 'FALHOU proprio com series' end || E'\n';

  -- Cada dia fica com pelo menos 1 exercicio
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  -- o dia 2 do plano de B tem um único exercício (hip-thrust)
  select pe.id into pe1 from public.plan_exercises pe
    join public.plan_days d on d.id = pe.plan_day_id and d.position = 2 and d.user_id = b limit 1;
  begin perform public.remove_plan_exercise(pe1);
    r := r || E'FALHOU o ultimo exercicio do dia foi removido\n';
  exception when sqlstate '23514' then r := r || E'OK     o ultimo exercicio de um dia nao se pode tirar\n'; end;

  -- B nao mexe no plano de A
  select id into pe_sup from public.plan_exercises where false;
  select public.remove_plan_exercise(pe_pro2) into v_bool;
  r := r || case when v_bool = false then 'OK     B nao consegue remover do plano de A' else 'FALHOU B removeu no plano de A' end || E'\n';
  begin perform public.add_library_exercise(dia_a, 'rolo-abdominal', 3, 8, 12, 60);
    r := r || E'FALHOU B escreveu no dia de A\n';
  exception when sqlstate '22023' then r := r || E'OK     B nao consegue acrescentar ao dia de A\n'; end;
  reset role;

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.add_library_exercise(dia_a, 'rolo-abdominal', 3, 8, 12, 60);
    r := r || E'FALHOU visitante juntou exercicio\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode juntar exercicios\n'; end;
  begin perform public.remove_plan_exercise(gen_random_uuid());
    r := r || E'FALHOU visitante removeu exercicio\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode remover exercicios\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
