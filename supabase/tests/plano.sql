-- ===========================================================================
-- Teste do questionário, da biblioteca e dos planos (Fase 3)
--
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
  pid2 uuid;
  v_dia uuid;
  plano_ok jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"Corpo inteiro A","focus":"Corpo inteiro","exercises":[
      {"position":1,"exercise_key":"agachamento-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":2,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":3,"exercise_key":"prancha","sets":3,"reps_min":30,"reps_max":45,"rest_seconds":45}]},
    {"position":2,"weekday":4,"name":"Corpo inteiro B","focus":"Corpo inteiro","exercises":[
      {"position":1,"exercise_key":"hip-thrust","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90},
      {"position":2,"exercise_key":"puxada-alta","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
  perfil_ok jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
begin
  -- Preparação: 2 contas (registos abertos só dentro deste teste, que é revertido)
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== BIBLIOTECA =====
  select count(*) into n from public.exercise_library;
  r := r || case when n >= 60 then 'OK     biblioteca carregada (' || n || ' exercicios)' else 'FALHOU biblioteca so tem ' || n end || E'\n';

  begin
    insert into public.exercise_library (key, name_pt, muscle_group, movement, requires, min_level, is_compound, video_url)
    values ('teste-video-mau', 'x', 'peito', 'isolamento', 'corpo', 'iniciante', false, 'https://evil.example.com/embed/abcdefghijk');
    r := r || E'FALHOU video de um site nao permitido foi aceite\n';
  exception when sqlstate '23514' then
    r := r || E'OK     so se aceitam videos incorporados do YouTube\n';
  end;

  insert into public.exercise_library (key, name_pt, muscle_group, movement, requires, min_level, is_compound, video_url)
  values ('teste-video-bom', 'x', 'peito', 'isolamento', 'corpo', 'iniciante', false, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
  r := r || E'OK     video do YouTube (nocookie) aceite\n';

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.exercise_library;
  r := r || case when n >= 60 then 'OK     utilizador com sessao le a biblioteca' else 'FALHOU A nao le a biblioteca' end || E'\n';

  begin
    insert into public.exercise_library (key, name_pt, muscle_group, movement, requires, min_level, is_compound)
    values ('hack', 'x', 'peito', 'isolamento', 'corpo', 'iniciante', false);
    r := r || E'FALHOU utilizador escreveu na biblioteca\n';
  exception when sqlstate '42501' then
    r := r || E'OK     ninguem escreve na biblioteca pela API\n';
  end;

  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  r := r || case when pid is not null then 'OK     A guarda o questionario e o plano' else 'FALHOU save_onboarding nao devolveu o plano' end || E'\n';

  select count(*) into n from public.profiles where id = a and goal = 'musculo' and level = 'intermedio'
    and days_per_week = 2 and equipment = 'ginasio' and session_minutes = 60 and onboarding_completed_at is not null;
  r := r || case when n = 1 then 'OK     perfil de A atualizado e marcado como concluido' else 'FALHOU perfil de A' end || E'\n';

  select count(*) into n from public.profiles where id = a and age is null and weight_kg is null and body_data_consent_at is null;
  r := r || case when n = 1 then 'OK     sem consentimento nao se guardam dados do corpo' else 'FALHOU guardou dados do corpo sem consentimento' end || E'\n';

  select count(*) into n from public.plan_days where plan_id = pid;
  r := r || case when n = 2 then 'OK     2 dias de treino guardados' else 'FALHOU dias: ' || n end || E'\n';
  select count(*) into n from public.plan_exercises pe join public.plan_days pd on pd.id = pe.plan_day_id where pd.plan_id = pid;
  r := r || case when n = 5 then 'OK     5 exercicios guardados nos dias certos' else 'FALHOU exercicios: ' || n end || E'\n';

  -- Segundo guardar: substitui o plano ativo
  select public.save_onboarding(perfil_ok, plano_ok) into pid2;
  select count(*) into n from public.plans where is_active;
  r := r || case when n = 1 then 'OK     so existe um plano ativo (o anterior foi desativado)' else 'FALHOU planos ativos: ' || n end || E'\n';
  select count(*) into n from public.plans;
  r := r || case when n = 2 then 'OK     o plano antigo fica guardado como historico' else 'FALHOU total de planos: ' || n end || E'\n';

  -- Tudo ou nada: exercicio inexistente
  begin
    perform public.save_onboarding(perfil_ok,
      '{"days":[{"position":1,"weekday":2,"name":"X","focus":"X","exercises":[{"position":1,"exercise_key":"nao-existe","sets":3,"reps_min":8,"reps_max":12,"rest_seconds":60}]},
                {"position":2,"weekday":4,"name":"Y","focus":"Y","exercises":[]}]}'::jsonb);
    r := r || E'FALHOU exercicio inexistente aceite\n';
  exception when sqlstate '23503' then
    r := r || E'OK     exercicio inexistente recusado\n';
  end;
  select count(*) into n from public.plans where is_active and id = pid2;
  r := r || case when n = 1 then 'OK     falha a meio nao estraga o plano ativo (tudo ou nada)' else 'FALHOU o plano ativo foi perdido' end || E'\n';

  begin
    perform public.save_onboarding('{"goal":"musculo","level":"intermedio","days_per_week":3,"equipment":"ginasio","session_minutes":60}'::jsonb, plano_ok);
    r := r || E'FALHOU numero de dias incoerente aceite\n';
  exception when sqlstate '22023' then
    r := r || E'OK     numero de dias incoerente recusado\n';
  end;

  begin
    perform public.save_onboarding(perfil_ok,
      '{"days":[{"position":1,"weekday":2,"name":"X","focus":"X","exercises":[]},{"position":2,"weekday":2,"name":"Y","focus":"Y","exercises":[]}]}'::jsonb);
    r := r || E'FALHOU dois treinos no mesmo dia da semana\n';
  exception when sqlstate '23505' then
    r := r || E'OK     nao se aceitam dois treinos no mesmo dia da semana\n';
  end;

  begin
    perform public.save_onboarding('{"goal":"voar","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb, plano_ok);
    r := r || E'FALHOU objetivo invalido aceite\n';
  exception when sqlstate '23514' then
    r := r || E'OK     objetivo invalido recusado\n';
  end;

  -- Dados do corpo: com consentimento
  perform public.save_onboarding(
    '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60,
      "body_consent":true,"age":30,"height_cm":180,"weight_kg":80.5,"sex":"masculino"}'::jsonb, plano_ok);
  select count(*) into n from public.profiles where id = a and age = 30 and height_cm = 180 and weight_kg = 80.5
    and sex = 'masculino' and body_data_consent_at is not null;
  r := r || case when n = 1 then 'OK     dados do corpo guardados com data do consentimento' else 'FALHOU dados do corpo' end || E'\n';

  begin
    update public.profiles set age = null where id = a;
    r := r || E'FALHOU dados do corpo incompletos aceites\n';
  exception when sqlstate '23514' then
    r := r || E'OK     dados do corpo so existem completos (todos ou nenhum)\n';
  end;

  -- Apagar o plano apaga os dias e exercicios
  delete from public.plans where id = pid2;
  select count(*) into n from public.plan_days where plan_id = pid2;
  r := r || case when n = 0 then 'OK     apagar um plano apaga os seus dias e exercicios' else 'FALHOU restos de plano' end || E'\n';
  reset role;

  -- Plano novo de A para os testes de B
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.save_onboarding(perfil_ok, plano_ok) into pid;
  select id into v_dia from public.plan_days where plan_id = pid limit 1;
  reset role;

  -- ===== UTILIZADOR B =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.plans;
  r := r || case when n = 0 then 'OK     B nao ve os planos de A' else 'FALHOU B ve ' || n || ' planos' end || E'\n';
  select count(*) into n from public.plan_days;
  r := r || case when n = 0 then 'OK     B nao ve os dias de A' else 'FALHOU B ve dias de A' end || E'\n';
  select count(*) into n from public.plan_exercises;
  r := r || case when n = 0 then 'OK     B nao ve os exercicios de A' else 'FALHOU B ve exercicios de A' end || E'\n';

  select count(*) into n from public.profiles where onboarding_completed_at is not null;
  r := r || case when n = 0 then 'OK     o perfil de B continua por concluir' else 'FALHOU perfil de B' end || E'\n';

  begin
    insert into public.plan_days (plan_id, position, weekday, name, focus) values (pid, 3, 6, 'invasor', 'x');
    r := r || E'FALHOU B acrescentou um dia ao plano de A\n';
  exception when sqlstate '23503' then
    r := r || E'OK     B nao consegue acrescentar dias ao plano de A\n';
  end;

  begin
    insert into public.plan_days (plan_id, user_id, position, weekday, name, focus) values (pid, a, 3, 6, 'invasor', 'x');
    r := r || E'FALHOU B escreveu em nome de A\n';
  exception when sqlstate '42501' then
    r := r || E'OK     B nao consegue escrever em nome de A\n';
  end;

  update public.plans set is_active = false where id = pid;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao consegue desativar o plano de A' else 'FALHOU B desativou plano de A' end || E'\n';

  delete from public.plan_days where id = v_dia;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao consegue apagar dias de A' else 'FALHOU B apagou dia de A' end || E'\n';

  begin
    update public.profiles set age = 30, height_cm = 180, weight_kg = 80, sex = 'masculino' where id = b;
    r := r || E'FALHOU dados do corpo guardados sem consentimento\n';
  exception when sqlstate '23514' then
    r := r || E'OK     dados do corpo exigem consentimento (regra da base de dados)\n';
  end;

  select public.save_onboarding(perfil_ok, plano_ok) into pid2;
  select count(*) into n from public.plans;
  r := r || case when n = 1 then 'OK     B cria o seu proprio plano e so ve esse' else 'FALHOU B ve ' || n || ' planos' end || E'\n';
  reset role;

  select count(*) into n from public.plans where is_active and user_id = a;
  r := r || case when n = 1 then 'OK     o plano de A continua ativo e intacto' else 'FALHOU plano de A' end || E'\n';

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;

  begin
    perform public.save_onboarding(perfil_ok, plano_ok);
    r := r || E'FALHOU visitante guardou um plano\n';
  exception when sqlstate '42501' then
    r := r || E'OK     visitante nao pode guardar planos\n';
  end;

  begin
    perform 1 from public.exercise_library;
    r := r || E'FALHOU visitante le a biblioteca\n';
  exception when sqlstate '42501' then
    r := r || E'OK     visitante sem login nao le a biblioteca\n';
  end;

  begin
    perform 1 from public.plans;
    r := r || E'FALHOU visitante le planos\n';
  exception when sqlstate '42501' then
    r := r || E'OK     visitante sem login nao le planos\n';
  end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
