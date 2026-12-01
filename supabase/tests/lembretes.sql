-- ===========================================================================
-- Teste dos lembretes por notificação (Fase 7B)
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- Termina SEMPRE com um erro de propósito para reverter tudo; a mensagem é o relatório.
-- Todas as linhas devem começar por "OK". "FALHOU" significa um problema a corrigir.
-- Datas usadas: 2026-12-01 é uma terça-feira; Lisboa = UTC no inverno e UTC+1 no verão.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  d uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  v_titulo text;
  v_corpo text;
  v_tipo text;
  v_bool boolean;
  ep_a text := 'https://push.exemplo.test/a1-' || repeat('x', 40);
  chave text := repeat('k', 40);
  seg text := repeat('s', 20);
  plano_ok jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"Empurrar","focus":"x","exercises":[
      {"position":1,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]},
    {"position":2,"weekday":4,"name":"Puxar","focus":"x","exercises":[
      {"position":1,"exercise_key":"remada-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
  perfil_ok jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  select u, inst, 'authenticated', 'authenticated', nm || '@teste.local', '{"display_name":"T"}'::jsonb, now(), now()
    from (values (a, 'a'), (b, 'b'), (c, 'c'), (d, 'd')) as t(u, nm);
  update public.app_config set signups_open = false;

  -- Cada utilizador faz o questionário (plano: terça e quinta) e liga os lembretes.
  foreach v_tipo in array array['a', 'b', 'c', 'd'] loop
    perform set_config('request.jwt.claims', json_build_object('sub',
      case v_tipo when 'a' then a when 'b' then b when 'c' then c else d end, 'role', 'authenticated')::text, true);
    set local role authenticated;
    perform public.save_onboarding(perfil_ok, plano_ok);
    perform public.save_push_subscription('https://push.exemplo.test/' || v_tipo || '-' || repeat('x', 40), chave, seg);
    perform public.save_reminder_settings(
      v_tipo <> 'b',            -- b: lembrete de treino desligado
      true,
      1050);                    -- 17:30
    reset role;
  end loop;

  -- ===== O QUE O SERVIDOR DECIDE =====
  -- Terça 17:30: dia de treino sem treino registado -> "treino"
  select count(*), min(kind), min(title), min(body) into n, v_tipo, v_titulo, v_corpo
    from public.due_reminders('2026-12-01 17:30:00+00') where user_id = a;
  r := r || case when n = 1 and v_tipo = 'treino' and v_titulo = 'Hoje é dia de treino' and v_corpo = 'Ainda não registaste o treino de Empurrar. Sem desculpas.'
            then 'OK     terca 17:30: lembrete de treino com o nome do treino' else 'FALHOU terca: ' || n || '/' || coalesce(v_tipo, '-') || '/' || coalesce(v_corpo, '-') end || E'\n';

  select count(*) into n from public.due_reminders('2026-12-01 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     chamar outra vez nao repete (um por dia)' else 'FALHOU repetiu ' || n end || E'\n';

  -- b tem o lembrete de treino desligado e a meta não está em risco: nada
  select count(*) into n from public.due_reminders('2026-12-01 17:30:00+00') where user_id = b;
  r := r || case when n = 0 then 'OK     com o lembrete de treino desligado, nada a uma terca normal' else 'FALHOU b recebeu' end || E'\n';

  -- Quarta: não é dia de treino e ainda há tempo -> nada
  select count(*) into n from public.due_reminders('2026-12-02 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     quarta (nao e dia de treino, ainda ha tempo): nada' else 'FALHOU quarta ' || n end || E'\n';

  -- Quinta: outro treino do plano
  select min(body) into v_corpo from public.due_reminders('2026-12-03 17:30:00+00') where user_id = a;
  r := r || case when v_corpo = 'Ainda não registaste o treino de Puxar. Sem desculpas.' then 'OK     quinta: o treino e o Puxar' else 'FALHOU quinta: ' || coalesce(v_corpo, '-') end || E'\n';

  -- Sexta: faltam 2 treinos e há 3 dias -> ainda nada
  select count(*) into n from public.due_reminders('2026-12-04 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     sexta (faltam 2, ha 3 dias): nada' else 'FALHOU sexta ' || n end || E'\n';

  -- Sábado: faltam 2 treinos e só restam 2 dias (sábado e domingo) -> "em-risco"
  select count(*), min(kind), min(title), min(body) into n, v_tipo, v_titulo, v_corpo
    from public.due_reminders('2026-12-05 17:30:00+00') where user_id = a;
  r := r || case when n = 1 and v_tipo = 'em-risco' and v_corpo = 'Faltam 2 treinos e só restam 2 dias. Treina hoje.'
            then 'OK     sabado: meta em risco (faltam 2, restam 2)' else 'FALHOU sabado: ' || n || '/' || coalesce(v_corpo, '-') end || E'\n';

  -- Já treinou na segunda: no domingo faltam 1 e resta 1 dia -> em risco, no singular
  insert into public.workouts (user_id, workout_date) values (a, '2026-11-30');
  select min(body) into v_corpo from public.due_reminders('2026-12-06 17:30:00+00') where user_id = a;
  r := r || case when v_corpo = 'Faltam 1 treino e só restam 1 dia. Treina hoje.' then 'OK     domingo com 1 treino feito: singular correto' else 'FALHOU domingo: ' || coalesce(v_corpo, '-') end || E'\n';

  -- Já treinou hoje: nunca incomoda
  insert into public.workouts (user_id, workout_date) values (a, '2026-12-08');
  select count(*) into n from public.due_reminders('2026-12-08 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     se ja treinou hoje, nao ha lembrete' else 'FALHOU lembrou quem ja treinou' end || E'\n';

  -- Meta impossível (já perdida): faltam 2 e só resta 1 dia -> não há lembrete de risco (nem treino, domingo não é dia de treino)
  select count(*) into n from public.due_reminders('2026-12-13 17:30:00+00') where user_id = c;
  r := r || case when n = 0 then 'OK     meta ja perdida (faltam 2, resta 1 dia): nada' else 'FALHOU lembrou meta perdida ' || n end || E'\n';

  -- ===== A HORA =====
  -- c: 17:44 (ainda dentro da janela de 15 minutos de quem escolheu 17:30) -> recebe; 17:45 -> não
  select count(*) into n from public.due_reminders('2026-12-15 17:44:00+00') where user_id = c;
  r := r || case when n = 1 then 'OK     17:44 ainda conta para quem escolheu 17:30' else 'FALHOU 17:44: ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-22 17:45:00+00') where user_id = c;
  r := r || case when n = 0 then 'OK     17:45 ja nao conta' else 'FALHOU 17:45: ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-29 17:15:00+00') where user_id = c;
  r := r || case when n = 0 then 'OK     17:15 ainda e cedo' else 'FALHOU 17:15: ' || n end || E'\n';

  -- Hora de Lisboa: em julho (UTC+1) as 17:30 locais são 16:30 UTC
  select count(*) into n from public.due_reminders('2027-07-06 16:30:00+00') where user_id = d;
  r := r || case when n = 1 then 'OK     verao: 17:30 de Lisboa = 16:30 UTC' else 'FALHOU verao: ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2027-07-13 17:30:00+00') where user_id = d;
  r := r || case when n = 0 then 'OK     verao: 17:30 UTC ja sao 18:30 em Lisboa' else 'FALHOU verao tarde: ' || n end || E'\n';

  -- Vários telemóveis: uma notificação por telemóvel
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
    values (d, 'https://push.exemplo.test/d2-' || repeat('x', 40), chave, seg);
  select count(*) into n from public.due_reminders('2027-07-20 16:30:00+00') where user_id = d;
  r := r || case when n = 2 then 'OK     2 telemoveis = 2 notificacoes' else 'FALHOU telemoveis: ' || n end || E'\n';

  -- Sem telemóvel registado, ninguém é avisado
  delete from public.push_subscriptions where user_id = c;
  select count(*) into n from public.due_reminders('2027-01-05 17:30:00+00') where user_id = c;
  r := r || case when n = 0 then 'OK     sem telemovel registado nao ha lembrete' else 'FALHOU sem telemovel: ' || n end || E'\n';

  -- ===== SEGURANÇA =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform * from public.due_reminders(now());
    r := r || E'FALHOU utilizador chamou due_reminders\n';
  exception when sqlstate '42501' then r := r || E'OK     um utilizador nao pode chamar due_reminders\n'; end;
  begin perform * from public.get_push_config();
    r := r || E'FALHOU utilizador leu as chaves do servidor\n';
  exception when sqlstate '42501' then r := r || E'OK     um utilizador nao le as chaves do servidor\n'; end;
  begin perform 1 from public.push_config;
    r := r || E'FALHOU utilizador leu push_config\n';
  exception when sqlstate '42501' then r := r || E'OK     um utilizador nao le a tabela push_config\n'; end;
  begin perform 1 from public.reminder_log;
    r := r || E'FALHOU utilizador leu reminder_log\n';
  exception when sqlstate '42501' then r := r || E'OK     um utilizador nao le o registo de lembretes\n'; end;
  begin perform public.save_reminder_settings(true, true, 1051);
    r := r || E'FALHOU hora que nao e multipla de 15\n';
  exception when sqlstate '23514' then r := r || E'OK     hora que nao e multipla de 15 recusada\n'; end;
  begin perform public.save_reminder_settings(true, true, 1500);
    r := r || E'FALHOU hora acima das 24h\n';
  exception when sqlstate '23514' then r := r || E'OK     hora invalida recusada\n'; end;
  begin perform public.save_push_subscription('http://inseguro.test/x', chave, seg);
    r := r || E'FALHOU endereco sem https\n';
  exception when sqlstate '23514' then r := r || E'OK     endereco sem https recusado\n'; end;

  select count(*) into n from public.push_subscriptions;
  r := r || case when n = 1 then 'OK     A so ve o seu telemovel' else 'FALHOU A ve ' || n end || E'\n';

  perform public.save_push_subscription(ep_a, chave, seg);
  perform public.save_push_subscription(ep_a, chave, seg);
  select count(*) into n from public.push_subscriptions where endpoint = ep_a;
  r := r || case when n = 1 then 'OK     guardar o mesmo telemovel duas vezes nao duplica' else 'FALHOU duplicou ' || n end || E'\n';

  select public.remove_push_subscription(ep_a) into v_bool;
  r := r || case when v_bool then 'OK     A remove o seu telemovel' else 'FALHOU remover' end || E'\n';
  select public.remove_push_subscription(ep_a) into v_bool;
  r := r || case when not v_bool then 'OK     remover outra vez devolve falso' else 'FALHOU removeu 2 vezes' end || E'\n';

  -- limite de 5 telemóveis (A já tem 1 do início)
  for n in 1..4 loop
    perform public.save_push_subscription('https://push.exemplo.test/lim' || n || '-' || repeat('x', 40), chave, seg);
  end loop;
  begin perform public.save_push_subscription('https://push.exemplo.test/lim9-' || repeat('x', 40), chave, seg);
    r := r || E'FALHOU limite de 5 telemoveis ignorado\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 5 telemoveis por pessoa\n'; end;
  reset role;

  -- B: isolamento
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.push_subscriptions where endpoint like '%lim%';
  r := r || case when n = 0 then 'OK     B nao ve os telemoveis de A' else 'FALHOU B ve ' || n end || E'\n';
  select public.remove_push_subscription('https://push.exemplo.test/lim1-' || repeat('x', 40)) into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue remover telemoveis de A' else 'FALHOU B removeu' end || E'\n';
  select count(*) into n from public.reminder_settings where user_id = a;
  r := r || case when n = 0 then 'OK     B nao ve as definicoes de A' else 'FALHOU B ve definicoes' end || E'\n';
  begin insert into public.reminder_settings (user_id, minute_of_day) values (a, 600) on conflict (user_id) do update set minute_of_day = 600;
    r := r || E'FALHOU B alterou definicoes de A\n';
  exception when sqlstate '42501' then r := r || E'OK     B nao altera as definicoes de A\n'; end;
  reset role;

  -- O servidor (service_role) consegue o que precisa
  set local role service_role;
  select count(*) into n from public.get_push_config();
  r := r || case when n = 1 then 'OK     o servidor le a configuracao' else 'FALHOU servidor sem configuracao' end || E'\n';
  select public.init_push_config('pub-teste', 'priv-teste') into v_bool;
  r := r || case when v_bool then 'OK     o servidor guarda as chaves na primeira vez' else 'FALHOU init' end || E'\n';
  select public.init_push_config('outra', 'outra') into v_bool;
  r := r || case when not v_bool then 'OK     as chaves nao se sobrepoem depois de guardadas' else 'FALHOU sobrepos chaves' end || E'\n';
  reset role;

  -- VISITANTE
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.save_push_subscription('https://push.exemplo.test/anon-' || repeat('x', 40), chave, seg);
    r := r || E'FALHOU visitante guardou telemovel\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode guardar telemoveis\n'; end;
  begin perform * from public.due_reminders(now());
    r := r || E'FALHOU visitante chamou due_reminders\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode chamar due_reminders\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
