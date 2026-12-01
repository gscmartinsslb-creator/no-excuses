-- ===========================================================================
-- Teste do registo de treinos (Fase 4A)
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
  id1 uuid;
  id2 uuid;
  v_bool boolean;
  v_reps integer;
  v_peso numeric;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- Botão "Fui ao ginásio"
  select public.mark_workout(current_date, 'Empurrar') into id1;
  r := r || case when id1 is not null then 'OK     marcar o treino de hoje cria o treino' else 'FALHOU mark_workout' end || E'\n';
  select public.mark_workout(current_date, 'Outro nome') into id2;
  select count(*) into n from public.workouts;
  r := r || case when n = 1 and id1 = id2 then 'OK     marcar duas vezes nao duplica (mesmo treino)' else 'FALHOU duplicou o treino' end || E'\n';

  begin perform public.mark_workout(current_date - 10);
    r := r || E'FALHOU data muito antiga aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     datas com mais de 7 dias sao recusadas\n'; end;
  begin perform public.mark_workout(current_date + 5);
    r := r || E'FALHOU data futura aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     datas futuras sao recusadas\n'; end;
  begin perform public.mark_workout(null);
    r := r || E'FALHOU data nula aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     data nula recusada\n'; end;

  -- Desfazer
  select public.undo_workout(current_date) into v_bool;
  select count(*) into n from public.workouts;
  r := r || case when v_bool and n = 0 then 'OK     desfazer apaga um treino sem series' else 'FALHOU desfazer' end || E'\n';
  select public.undo_workout(current_date) into v_bool;
  r := r || case when not v_bool then 'OK     desfazer sem treino devolve falso' else 'FALHOU desfazer inexistente' end || E'\n';

  -- Registar series
  perform public.log_set(current_date, 'supino-plano', 1, 8, 60, 'Empurrar');
  select count(*) into n from public.workouts;
  r := r || case when n = 1 then 'OK     registar uma serie cria o treino do dia' else 'FALHOU treino nao criado' end || E'\n';

  perform public.log_set(current_date, 'supino-plano', 1, 10, 62.5);
  select count(*), max(reps), max(weight_kg) into n, v_reps, v_peso from public.exercise_logs;
  r := r || case when n = 1 and v_reps = 10 and v_peso = 62.5 then 'OK     registar a mesma serie corrige-a em vez de duplicar' else 'FALHOU correcao de serie' end || E'\n';

  begin perform public.log_set(current_date, 'nao-existe', 1, 8, 60);
    r := r || E'FALHOU exercicio desconhecido aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     exercicio desconhecido recusado\n'; end;
  begin perform public.log_set(current_date, 'supino-plano', 2, -1, 60);
    r := r || E'FALHOU repeticoes negativas aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     repeticoes negativas recusadas\n'; end;
  begin perform public.log_set(current_date, 'supino-plano', 2, 8, 1001);
    r := r || E'FALHOU carga absurda aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     carga acima de 1000 kg recusada\n'; end;
  begin perform public.log_set(current_date, 'supino-plano', 0, 8, 60);
    r := r || E'FALHOU serie numero 0 aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     numero de serie invalido recusado\n'; end;

  -- Desfazer com series: nao apaga
  select public.undo_workout(current_date) into v_bool;
  select count(*) into n from public.workouts;
  r := r || case when not v_bool and n = 1 then 'OK     nao se desfaz um treino que ja tem series' else 'FALHOU apagou treino com series' end || E'\n';

  -- Mais series e outro exercicio
  perform public.log_set(current_date, 'supino-plano', 2, 6, 60);
  perform public.log_set(current_date, 'press-militar', 1, 10, 20);

  select count(*) into n from public.day_logs(current_date);
  r := r || case when n = 3 then 'OK     day_logs devolve as 3 series de hoje' else 'FALHOU day_logs: ' || n end || E'\n';
  select count(*) into n from public.day_logs(current_date - 1);
  r := r || case when n = 0 then 'OK     day_logs de outro dia vem vazio' else 'FALHOU day_logs de outro dia' end || E'\n';

  select count(*) into n from public.workout_summary() where workout_date = current_date and exercises = 2 and sets = 3;
  r := r || case when n = 1 then 'OK     resumo: 2 exercicios e 3 series' else 'FALHOU workout_summary' end || E'\n';

  -- Historico: ontem (outro treino) e hoje
  perform public.log_set(current_date - 1, 'supino-plano', 1, 10, 50);
  perform public.log_set(current_date - 1, 'supino-plano', 2, 8, 60);
  perform public.log_set(current_date - 1, 'supino-plano', 3, 6, 60);

  select count(*) into n from public.exercise_history(array['supino-plano']);
  r := r || case when n = 2 then 'OK     historico: um ponto por treino' else 'FALHOU historico: ' || n end || E'\n';
  select best_weight, best_reps into v_peso, v_reps from public.exercise_history(array['supino-plano']) where workout_date = current_date - 1;
  r := r || case when v_peso = 60 and v_reps = 8 then 'OK     a melhor serie de ontem e 60 kg x 8 (desempate pelas repeticoes)' else 'FALHOU melhor serie: ' || v_peso || 'x' || v_reps end || E'\n';
  select count(*) into n from public.exercise_history(array['supino-plano'], 1);
  r := r || case when n = 1 then 'OK     o limite devolve so o mais recente' else 'FALHOU limite' end || E'\n';
  select count(*) into n from public.exercise_history(array['supino-plano', 'press-militar']);
  r := r || case when n = 3 then 'OK     varios exercicios numa so chamada' else 'FALHOU varios exercicios: ' || n end || E'\n';
  select count(*) into n from public.exercise_history(array['nao-existe']);
  r := r || case when n = 0 then 'OK     exercicio sem historico devolve vazio' else 'FALHOU historico vazio' end || E'\n';

  -- Apagar uma serie
  select public.delete_set(current_date, 'press-militar', 1) into v_bool;
  select count(*) into n from public.day_logs(current_date);
  r := r || case when v_bool and n = 2 then 'OK     apagar uma serie funciona' else 'FALHOU delete_set' end || E'\n';
  select public.delete_set(current_date, 'press-militar', 1) into v_bool;
  r := r || case when not v_bool then 'OK     apagar uma serie inexistente devolve falso' else 'FALHOU delete_set inexistente' end || E'\n';
  reset role;

  -- ===== UTILIZADOR B =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.workout_summary();
  r := r || case when n = 0 then 'OK     B nao ve os treinos de A no resumo' else 'FALHOU B ve ' || n || ' treinos' end || E'\n';
  select count(*) into n from public.day_logs(current_date);
  r := r || case when n = 0 then 'OK     B nao ve as series de A' else 'FALHOU B ve series de A' end || E'\n';
  select count(*) into n from public.exercise_history(array['supino-plano']);
  r := r || case when n = 0 then 'OK     B nao ve o historico de A' else 'FALHOU B ve historico de A' end || E'\n';
  select public.undo_workout(current_date) into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue desfazer treinos de A' else 'FALHOU B desfez treino de A' end || E'\n';
  select public.delete_set(current_date, 'supino-plano', 1) into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue apagar series de A' else 'FALHOU B apagou serie de A' end || E'\n';

  perform public.log_set(current_date, 'supino-plano', 1, 1, 5);
  select count(*) into n from public.workouts;
  r := r || case when n = 1 then 'OK     B cria o seu proprio treino (so ve esse)' else 'FALHOU treinos de B: ' || n end || E'\n';
  reset role;

  select reps, weight_kg into v_reps, v_peso from public.exercise_logs
    where user_id = a and exercise_key = 'supino-plano' and set_number = 1
      and workout_id = (select id from public.workouts where user_id = a and workout_date = current_date);
  r := r || case when v_reps = 10 and v_peso = 62.5 then 'OK     a serie de A ficou intacta depois de B registar' else 'FALHOU serie de A alterada' end || E'\n';

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.mark_workout(current_date);
    r := r || E'FALHOU visitante marcou um treino\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode marcar treinos\n'; end;
  begin perform public.log_set(current_date, 'supino-plano', 1, 8, 60);
    r := r || E'FALHOU visitante registou uma serie\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode registar series\n'; end;
  begin perform 1 from public.workout_summary();
    r := r || E'FALHOU visitante le o resumo\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le o resumo\n'; end;
  begin perform 1 from public.exercise_history(array['supino-plano']);
    r := r || E'FALHOU visitante le o historico\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le o historico\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
