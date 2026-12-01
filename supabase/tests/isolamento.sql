-- ===========================================================================
-- Teste de isolamento entre utilizadores (Fase 2)
--
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- O bloco termina SEMPRE com um erro de propósito para reverter tudo, por isso não deixa
-- contas nem dados de teste. A mensagem do erro é o relatório: todas as linhas devem
-- começar por "OK". Se alguma começar por "FALHOU", há uma falha de segurança.
--
-- Correr de novo sempre que o modelo de dados ou as regras (RLS) mudarem.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  wa uuid;
  n integer;
  r text := '';
  inst uuid := '00000000-0000-0000-0000-000000000000';
begin
  -- Preparação: 2 contas (registos abertos só dentro deste teste, que é revertido)
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  select count(*) into n from public.profiles where id in (a, b);
  r := r || case when n = 2 then 'OK     perfis criados automaticamente' else 'FALHOU perfis: ' || n end || E'\n';

  -- ===== CONVITES =====
  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (gen_random_uuid(), inst, 'authenticated', 'authenticated', 'c@teste.local', '{}'::jsonb, now(), now());
    r := r || E'FALHOU registo SEM convite foi aceite\n';
  exception when sqlstate 'P0001' then
    r := r || E'OK     registo sem convite bloqueado\n';
  end;

  insert into public.invites (code, max_uses) values ('teste-valido', 1);

  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (gen_random_uuid(), inst, 'authenticated', 'authenticated', 'd@teste.local', '{"invite_code":"errado-123"}'::jsonb, now(), now());
    r := r || E'FALHOU convite errado foi aceite\n';
  exception when sqlstate 'P0001' then
    r := r || E'OK     convite errado bloqueado\n';
  end;

  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (gen_random_uuid(), inst, 'authenticated', 'authenticated', 'e@teste.local', '{"invite_code":"  TESTE-VALIDO "}'::jsonb, now(), now());
    r := r || E'OK     convite valido aceite (ignora maiusculas e espacos)\n';
  exception when others then
    r := r || E'FALHOU convite valido foi recusado: ' || sqlerrm || E'\n';
  end;

  begin
    insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
    values (gen_random_uuid(), inst, 'authenticated', 'authenticated', 'f@teste.local', '{"invite_code":"teste-valido"}'::jsonb, now(), now());
    r := r || E'FALHOU convite de uso unico foi usado 2 vezes\n';
  exception when sqlstate 'P0001' then
    r := r || E'OK     convite de uso unico nao pode ser reutilizado\n';
  end;

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  insert into public.workouts (workout_date, plan_day) values (current_date, 'terça') returning id into wa;
  select count(*) into n from public.workouts;
  r := r || case when n = 1 then 'OK     A cria e ve o seu treino' else 'FALHOU A ve ' || n || ' treinos' end || E'\n';

  begin
    insert into public.workouts (user_id, workout_date) values (b, current_date + 1);
    r := r || E'FALHOU A criou um treino em nome de B\n';
  exception when sqlstate '42501' then
    r := r || E'OK     A nao consegue criar treinos em nome de B\n';
  end;

  begin
    insert into public.workouts (workout_date) values (current_date);
    r := r || E'FALHOU dois treinos no mesmo dia\n';
  exception when sqlstate '23505' then
    r := r || E'OK     so um treino por dia\n';
  end;

  insert into public.exercise_logs (workout_id, exercise_key, set_number, reps, weight_kg)
  values (wa, 'supino-plano', 1, 8, 60);

  begin
    update public.workouts set user_id = b where id = wa;
    r := r || E'FALHOU A passou o seu treino para B\n';
  exception when sqlstate '42501' then
    r := r || E'OK     A nao consegue mudar o dono de um treino\n';
  end;

  begin
    insert into public.exercise_logs (workout_id, exercise_key, set_number, reps, weight_kg)
    values (wa, 'supino-plano', 2, -5, 60);
    r := r || E'FALHOU repeticoes negativas aceites\n';
  exception when sqlstate '23514' then
    r := r || E'OK     valores invalidos (reps negativas) rejeitados\n';
  end;
  reset role;

  -- ===== UTILIZADOR B =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.workouts;
  r := r || case when n = 0 then 'OK     B nao ve treinos de A' else 'FALHOU B ve ' || n || ' treinos de A' end || E'\n';
  select count(*) into n from public.exercise_logs;
  r := r || case when n = 0 then 'OK     B nao ve series de A' else 'FALHOU B ve ' || n || ' series de A' end || E'\n';
  select count(*) into n from public.profiles;
  r := r || case when n = 1 then 'OK     B so ve o proprio perfil' else 'FALHOU B ve ' || n || ' perfis' end || E'\n';

  update public.workouts set plan_day = 'hack' where id = wa;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao consegue alterar treinos de A' else 'FALHOU B alterou treino de A' end || E'\n';

  delete from public.workouts where id = wa;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao consegue apagar treinos de A' else 'FALHOU B apagou treino de A' end || E'\n';

  update public.profiles set display_name = 'hack' where id = a;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao consegue alterar o perfil de A' else 'FALHOU B alterou perfil de A' end || E'\n';

  begin
    insert into public.exercise_logs (workout_id, exercise_key, set_number, reps, weight_kg)
    values (wa, 'supino-plano', 9, 8, 60);
    r := r || E'FALHOU B pendurou uma serie no treino de A\n';
  exception when sqlstate '23503' then
    r := r || E'OK     B nao consegue acrescentar series ao treino de A\n';
  end;

  begin
    perform 1 from public.invites;
    r := r || E'FALHOU utilizador autenticado le os convites\n';
  exception when sqlstate '42501' then
    r := r || E'OK     convites invisiveis para utilizadores\n';
  end;

  begin
    perform 1 from public.app_config;
    r := r || E'FALHOU utilizador autenticado le a configuracao\n';
  exception when sqlstate '42501' then
    r := r || E'OK     configuracao invisivel para utilizadores\n';
  end;
  reset role;

  -- ===== VISITANTE SEM LOGIN =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;

  begin
    perform 1 from public.workouts;
    r := r || E'FALHOU visitante le treinos\n';
  exception when sqlstate '42501' then
    r := r || E'OK     visitante sem login nao le treinos\n';
  end;

  begin
    perform 1 from public.profiles;
    r := r || E'FALHOU visitante le perfis\n';
  exception when sqlstate '42501' then
    r := r || E'OK     visitante sem login nao le perfis\n';
  end;

  begin
    perform public.check_signup_allowed();
    r := r || E'FALHOU visitante chama a funcao de convites\n';
  exception when sqlstate '42501' then
    r := r || E'OK     funcoes internas nao chamaveis pela API\n';
  end;

  perform public.ping();
  r := r || E'OK     ping (manter ativo) funciona sem login\n';
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
