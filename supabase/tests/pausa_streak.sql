-- ===========================================================================
-- Teste da semana de pausa do streak (Fase 4)
-- Como correr: colar no editor SQL do Supabase. Termina SEMPRE com um erro de propósito (reverte tudo).
-- Todas as linhas devem começar por "OK".
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  v_semana date;
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_esperada date;
  v_bool boolean;
  v_json jsonb;
  perfil_ok jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
  plano_ok jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"Empurrar","focus":"x","exercises":[
      {"position":1,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]},
    {"position":2,"weekday":4,"name":"Puxar","focus":"x","exercises":[
      {"position":1,"exercise_key":"remada-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;
  v_esperada := v_hoje - (extract(isodow from v_hoje)::integer - 1);

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select public.declare_pause() into v_semana;
  r := r || case when v_semana = v_esperada then 'OK     declarar pausa devolve a segunda-feira desta semana' else 'FALHOU semana: ' || v_semana end || E'\n';
  perform public.declare_pause();
  select count(*) into n from public.streak_pauses;
  r := r || case when n = 1 then 'OK     declarar duas vezes na mesma semana nao duplica' else 'FALHOU duplicou: ' || n end || E'\n';
  select count(*) into n from public.my_pauses();
  r := r || case when n = 1 then 'OK     my_pauses devolve a pausa' else 'FALHOU my_pauses: ' || n end || E'\n';

  select public.cancel_pause() into v_bool;
  r := r || case when v_bool then 'OK     cancelar a pausa desta semana' else 'FALHOU cancelar' end || E'\n';
  select public.cancel_pause() into v_bool;
  r := r || case when not v_bool then 'OK     cancelar sem pausa devolve falso' else 'FALHOU cancelou duas vezes' end || E'\n';

  -- Regra das 8 semanas (ensaiada com pausas diretas, que a própria pessoa pode inserir)
  insert into public.streak_pauses (week_start) values (v_esperada - 49); -- há 7 semanas
  begin perform public.declare_pause();
    r := r || E'FALHOU pausa a 7 semanas da anterior aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     pausa a menos de 8 semanas da anterior recusada\n'; end;
  delete from public.streak_pauses where week_start = v_esperada - 49;
  insert into public.streak_pauses (week_start) values (v_esperada - 56); -- há 8 semanas
  perform public.declare_pause();
  select count(*) into n from public.streak_pauses where week_start = v_esperada;
  r := r || case when n = 1 then 'OK     pausa a 8 semanas da anterior aceite' else 'FALHOU pausa a 8 semanas' end || E'\n';

  -- Só segundas-feiras
  begin insert into public.streak_pauses (week_start) values (v_esperada + 1);
    r := r || E'FALHOU a tabela aceitou uma terca-feira\n';
  exception when sqlstate '23514' then r := r || E'OK     a tabela so aceita segundas-feiras\n'; end;

  -- Exportar inclui as pausas
  select jsonb_array_length(public.export_my_data() -> 'semanas_de_pausa') into n;
  r := r || case when n = 2 then 'OK     exportar inclui as semanas de pausa' else 'FALHOU exportar: ' || n end || E'\n';

  -- ===== B não vê nem mexe =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.streak_pauses;
  r := r || case when n = 0 then 'OK     B nao ve pausas de A (tabela)' else 'FALHOU B ve pausas: ' || n end || E'\n';
  select count(*) into n from public.my_pauses();
  r := r || case when n = 0 then 'OK     B nao ve pausas de A (funcao)' else 'FALHOU my_pauses de B: ' || n end || E'\n';
  delete from public.streak_pauses;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao apaga pausas de A' else 'FALHOU B apagou' end || E'\n';
  begin insert into public.streak_pauses (user_id, week_start) values (a, date '2020-01-06');
    r := r || E'FALHOU B inseriu pausa em nome de A\n';
  exception when sqlstate '42501' then r := r || E'OK     B nao insere pausas em nome de A\n'; end;
  perform public.declare_pause(); -- B pode ter a sua
  select count(*) into n from public.streak_pauses;
  r := r || case when n = 1 then 'OK     B tem a sua propria pausa independente' else 'FALHOU pausa de B: ' || n end || E'\n';

  -- ===== Visitante =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.declare_pause();
    r := r || E'FALHOU visitante declarou pausa\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode declarar pausa\n'; end;
  begin perform 1 from public.streak_pauses;
    r := r || E'FALHOU visitante le pausas\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le pausas\n'; end;
  reset role;

  -- ===== Lembretes: não avisam numa semana de pausa =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.save_onboarding(perfil_ok, plano_ok);
  perform public.save_push_subscription('https://push.exemplo.test/a-' || repeat('x', 40), repeat('k', 40), repeat('s', 20));
  perform public.save_reminder_settings(true, true, 1050);
  reset role;

  -- Terça 2026-12-01 17:30 (Lisboa): sem pausa há lembrete de treino...
  delete from public.streak_pauses where user_id = a; -- limpar as pausas ensaiadas acima (a semana atual pode coincidir com 30/11)
  select count(*) into n from public.due_reminders('2026-12-01 17:30:00+00') where user_id = a;
  r := r || case when n = 1 then 'OK     sem pausa a terca avisa (prova do teste seguinte)' else 'FALHOU sem pausa: ' || n end || E'
';
  delete from public.reminder_log where user_id = a;

  -- ...e com a semana de 30/11 em pausa, não avisa.
  insert into public.streak_pauses (user_id, week_start) values (a, date '2026-11-30');
  select count(*) into n from public.due_reminders('2026-12-01 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     numa semana de pausa o lembrete de treino nao avisa' else 'FALHOU avisou em pausa: ' || n end || E'
';
  -- Sábado (meta em risco noutra semana): também não avisa em pausa.
  select count(*) into n from public.due_reminders('2026-12-05 17:30:00+00') where user_id = a;
  r := r || case when n = 0 then 'OK     numa semana de pausa o lembrete de meta em risco nao avisa' else 'FALHOU risco em pausa: ' || n end || E'
';

  -- O bot recebe as pausas (o segredo é gerado pela base; aqui cria-se um temporário para a pessoa A).
  delete from public.bot_config;
  insert into public.bot_config (user_id) values (a);
  select public.bot_resumo(secret) into v_json from public.bot_config where id = 1;
  r := r || case when jsonb_array_length(v_json -> 'pausas') >= 1 and (v_json -> 'pausas') ? '2026-11-30' then 'OK     bot_resumo devolve as semanas pausadas' else 'FALHOU bot_resumo: ' || coalesce((v_json -> 'pausas')::text, 'sem campo') end || E'
';

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
