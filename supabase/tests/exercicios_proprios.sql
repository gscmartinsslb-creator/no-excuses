-- ===========================================================================
-- Teste dos exercícios próprios (Fase 4B)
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
  ex1 uuid;
  ex2 uuid;
  pe1 uuid;
  v_bool boolean;
  v_pos integer;
  v_nome text;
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

  select public.add_custom_exercise(dia_a, '  Remada no TRX  ', 'costas', false, 3, 8, 12, 60, null) into ex1;
  r := r || case when ex1 is not null then 'OK     A cria um exercicio proprio' else 'FALHOU criar' end || E'\n';

  select name into v_nome from public.user_exercises where id = ex1;
  r := r || case when v_nome = 'Remada no TRX' then 'OK     o nome fica sem espacos a mais' else 'FALHOU nome: [' || v_nome || ']' end || E'\n';

  select position, 1 into v_pos, n from public.plan_exercises where user_exercise_id = ex1 and exercise_key is null;
  r := r || case when v_pos = 4 then 'OK     entra no fim do dia (posicao 4)' else 'FALHOU posicao: ' || coalesce(v_pos::text, 'null') end || E'\n';

  select id into pe1 from public.plan_exercises where user_exercise_id = ex1;

  begin perform public.add_custom_exercise(dia_a, 'x', 'costas', false, 3, 8, 12, 60);
    r := r || E'FALHOU nome de 1 letra aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     nome demasiado curto recusado\n'; end;
  begin perform public.add_custom_exercise(dia_a, repeat('a', 61), 'costas', false, 3, 8, 12, 60);
    r := r || E'FALHOU nome muito longo aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     nome demasiado longo recusado\n'; end;
  begin perform public.add_custom_exercise(dia_a, 'Teste', 'dedos', false, 3, 8, 12, 60);
    r := r || E'FALHOU grupo invalido aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     grupo muscular invalido recusado\n'; end;
  begin perform public.add_custom_exercise(dia_a, 'Teste', 'costas', false, 0, 8, 12, 60);
    r := r || E'FALHOU 0 series aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     0 series recusadas\n'; end;
  begin perform public.add_custom_exercise(dia_a, 'Teste', 'costas', false, 3, 12, 8, 60);
    r := r || E'FALHOU minimo maior que o maximo aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     repeticoes minimas maiores que as maximas recusadas\n'; end;
  begin perform public.add_custom_exercise(dia_a, 'Teste', 'costas', false, 3, 8, 12, 60, 'https://evil.example.com/embed/abcdefghijk');
    r := r || E'FALHOU video de site nao permitido aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     so videos incorporados do YouTube\n'; end;
  select public.add_custom_exercise(dia_a, 'Prancha com peso', 'core', true, 3, 30, 45, 45, '  https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ  ') into ex2;
  r := r || case when ex2 is not null then 'OK     video do YouTube aceite (espacos limpos)' else 'FALHOU video valido' end || E'\n';

  begin perform public.add_custom_exercise(dia_b, 'Invasor', 'costas', false, 3, 8, 12, 60);
    r := r || E'FALHOU A escreveu no dia de B\n';
  exception when sqlstate '22023' then r := r || E'OK     A nao consegue acrescentar ao dia de B\n'; end;
  begin perform public.add_custom_exercise(gen_random_uuid(), 'Fantasma', 'costas', false, 3, 8, 12, 60);
    r := r || E'FALHOU dia inexistente aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     dia inexistente recusado\n'; end;

  -- Registar series no exercicio proprio
  perform public.log_set(current_date, 'u:' || ex1::text, 1, 10, 0, 'A');
  select count(*) into n from public.exercise_logs where exercise_key = 'u:' || ex1::text;
  r := r || case when n = 1 then 'OK     A regista uma serie no exercicio proprio' else 'FALHOU log_set proprio' end || E'\n';
  begin perform public.log_set(current_date, 'u:' || gen_random_uuid()::text, 1, 10, 0);
    r := r || E'FALHOU exercicio proprio inexistente aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     exercicio proprio inexistente recusado\n'; end;
  begin perform public.log_set(current_date, 'u:nao-e-uuid', 1, 10, 0);
    r := r || E'FALHOU chave mal formada aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     chave de exercicio mal formada recusada\n'; end;
  select count(*) into n from public.exercise_history(array['u:' || ex1::text]);
  r := r || case when n = 1 then 'OK     o historico funciona para exercicios proprios' else 'FALHOU historico proprio' end || E'\n';

  -- Restricoes diretas na tabela
  begin insert into public.plan_exercises (plan_day_id, position, sets, reps_min, reps_max, rest_seconds)
          values (dia_a, 11, 3, 8, 12, 60);
    r := r || E'FALHOU linha sem nenhum exercicio aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     uma linha do plano tem de ter um exercicio\n'; end;
  begin insert into public.plan_exercises (plan_day_id, position, exercise_key, user_exercise_id, sets, reps_min, reps_max, rest_seconds)
          values (dia_a, 11, 'prancha', ex1, 3, 8, 12, 60);
    r := r || E'FALHOU linha com dois exercicios aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     uma linha do plano nao pode ter dois exercicios\n'; end;

  -- Remover: com series fica guardado, sem series apaga
  select public.remove_custom_exercise(pe1) into v_bool;
  select count(*) into n from public.user_exercises where id = ex1;
  r := r || case when v_bool and n = 1 then 'OK     remover do plano mantem o exercicio se ja teve series (historico)' else 'FALHOU remover com historico' end || E'\n';
  select count(*) into n from public.plan_exercises where user_exercise_id = ex1;
  r := r || case when n = 0 then 'OK     o exercicio saiu do plano' else 'FALHOU continua no plano' end || E'\n';

  select id into pe1 from public.plan_exercises where user_exercise_id = ex2;
  select public.remove_custom_exercise(pe1) into v_bool;
  select count(*) into n from public.user_exercises where id = ex2;
  r := r || case when v_bool and n = 0 then 'OK     remover um exercicio sem series apaga-o por completo' else 'FALHOU remover sem historico' end || E'\n';
  select public.remove_custom_exercise(gen_random_uuid()) into v_bool;
  r := r || case when not v_bool then 'OK     remover algo inexistente devolve falso' else 'FALHOU remover inexistente' end || E'\n';

  -- Limite de 12 exercicios por dia (o dia A tem 3 da biblioteca)
  for n in 1..9 loop
    perform public.add_custom_exercise(dia_a, 'Extra ' || n, 'core', false, 2, 8, 12, 60);
  end loop;
  begin perform public.add_custom_exercise(dia_a, 'Extra 10', 'core', false, 2, 8, 12, 60);
    r := r || E'FALHOU 13.o exercicio no dia aceite\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 12 exercicios por dia\n'; end;
  reset role;

  -- ===== UTILIZADOR B =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.user_exercises;
  r := r || case when n = 0 then 'OK     B nao ve os exercicios proprios de A' else 'FALHOU B ve ' || n || ' exercicios de A' end || E'\n';

  begin perform public.log_set(current_date, 'u:' || ex1::text, 1, 5, 0);
    r := r || E'FALHOU B registou series num exercicio de A\n';
  exception when sqlstate '22023' then r := r || E'OK     B nao consegue usar exercicios proprios de A\n'; end;

  select id into pe1 from (select id from public.plan_exercises limit 1) x;
  select public.remove_custom_exercise(gen_random_uuid()) into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue remover exercicios de A' else 'FALHOU B removeu' end || E'\n';

  begin insert into public.user_exercises (user_id, name, muscle_group) values (a, 'Falso', 'core');
    r := r || E'FALHOU B criou um exercicio em nome de A\n';
  exception when sqlstate '42501' then r := r || E'OK     B nao consegue criar exercicios em nome de A\n'; end;

  -- A para o limite global de 30
  reset role;
  insert into public.user_exercises (user_id, name, muscle_group)
    select b, 'Enchimento ' || g, 'core' from generate_series(1, 30) g;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.add_custom_exercise(dia_b, 'Trinta e um', 'core', false, 2, 8, 12, 60);
    r := r || E'FALHOU limite de 30 exercicios proprios ignorado\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 30 exercicios proprios por utilizador\n'; end;
  reset role;

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.add_custom_exercise(dia_a, 'Anon', 'core', false, 2, 8, 12, 60);
    r := r || E'FALHOU visitante criou exercicio\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode criar exercicios\n'; end;
  begin perform 1 from public.user_exercises;
    r := r || E'FALHOU visitante le exercicios proprios\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le exercicios proprios\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
