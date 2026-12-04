-- ===========================================================================
-- Teste da meta de cada semana (mudar de plano, 2026-12-04)
-- Como correr: colar no editor SQL do Supabase. Termina SEMPRE com um erro de propósito (reverte tudo).
-- Todas as linhas devem começar por "OK".
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  v_tipo text;
  v_json jsonb;
  perfil_2 jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":2,"equipment":"ginasio","session_minutes":60}'::jsonb;
  plano_2 jsonb := '{"days":[
    {"position":1,"weekday":2,"name":"Empurrar","focus":"x","exercises":[
      {"position":1,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]},
    {"position":2,"weekday":4,"name":"Puxar","focus":"x","exercises":[
      {"position":1,"exercise_key":"remada-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
  perfil_3 jsonb := '{"goal":"musculo","level":"intermedio","days_per_week":3,"equipment":"ginasio","session_minutes":60}'::jsonb;
  plano_3 jsonb := '{"days":[
    {"position":1,"weekday":1,"name":"Empurrar","focus":"x","exercises":[
      {"position":1,"exercise_key":"supino-plano","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]},
    {"position":2,"weekday":3,"name":"Puxar","focus":"x","exercises":[
      {"position":1,"exercise_key":"remada-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]},
    {"position":3,"weekday":5,"name":"Pernas","focus":"x","exercises":[
      {"position":1,"exercise_key":"agachamento-barra","sets":4,"reps_min":6,"reps_max":10,"rest_seconds":90}]}]}'::jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- A pessoa fez o questionário com 2 dias e depois mudou para 3 (na quarta 2/12).
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.save_onboarding(perfil_2, plano_2);
  perform public.save_onboarding(perfil_3, plano_3);
  perform public.save_push_subscription('https://push.exemplo.test/a-' || repeat('x', 40), repeat('k', 40), repeat('s', 20));
  perform public.save_reminder_settings(false, true, 1050);
  begin perform public.meta_da_semana(a, date '2026-11-30');
    r := r || E'FALHOU authenticated consegue chamar meta_da_semana\n';
  exception when sqlstate '42501' then r := r || E'OK     meta_da_semana fica vedada a quem usa o site\n'; end;
  reset role;

  update public.plans set created_at = '2026-11-01 10:00:00+00' where user_id = a and days_per_week = 2;
  update public.plans set created_at = '2026-12-02 12:00:00+00' where user_id = a and days_per_week = 3;

  select count(*) into n from public.plans where user_id = a;
  r := r || case when n = 2 then 'OK     o plano antigo fica guardado (inativo)' else 'FALHOU planos: ' || n end || E'\n';

  r := r || case when public.meta_da_semana(a, date '2026-11-30') = 2 then 'OK     semana em que mudou: meta antiga (2)' else 'FALHOU semana de 30/11: ' || public.meta_da_semana(a, date '2026-11-30') end || E'\n';
  r := r || case when public.meta_da_semana(a, date '2026-12-07') = 3 then 'OK     semana seguinte: meta nova (3)' else 'FALHOU semana de 7/12: ' || public.meta_da_semana(a, date '2026-12-07') end || E'\n';
  r := r || case when public.meta_da_semana(a, date '2026-10-26') = 2 then 'OK     antes do primeiro plano: o primeiro (2)' else 'FALHOU antes do 1.º plano' end || E'\n';
  update public.plans set created_at = '2026-12-07 08:00:00+00' where user_id = a and days_per_week = 3;
  r := r || case when public.meta_da_semana(a, date '2026-12-07') = 3 then 'OK     plano criado na propria segunda ja conta nessa semana' else 'FALHOU plano da segunda' end || E'\n';
  update public.plans set created_at = '2026-12-02 12:00:00+00' where user_id = a and days_per_week = 3;
  r := r || case when public.meta_da_semana(gen_random_uuid(), date '2026-12-07') is null then 'OK     sem planos devolve vazio' else 'FALHOU sem planos' end || E'\n';

  -- Domingo 6/12 17:30 com 1 treino nesta semana: com a meta antiga (2) falta 1 e resta 1 dia -> meta em risco.
  -- (Com a meta atual, 3, já não dava e não avisava: é isto que prova a regra.)
  insert into public.workouts (user_id, workout_date) values (a, date '2026-12-01');
  select kind into v_tipo from public.due_reminders('2026-12-06 17:30:00+00') where user_id = a;
  r := r || case when v_tipo = 'em-risco' then 'OK     due_reminders usa a meta da semana (em risco com meta 2)' else 'FALHOU due_reminders: ' || coalesce(v_tipo, 'nada') end || E'\n';

  -- O bot recebe o histórico de planos.
  delete from public.bot_config;
  insert into public.bot_config (user_id) values (a);
  select public.bot_resumo(secret) into v_json from public.bot_config where id = 1;
  r := r || case when jsonb_array_length(v_json -> 'metas') = 2
                  and v_json -> 'metas' -> 0 ->> 'desde' = '2026-11-01' and (v_json -> 'metas' -> 0 ->> 'dias')::int = 2
                  and v_json -> 'metas' -> 1 ->> 'desde' = '2026-12-02' and (v_json -> 'metas' -> 1 ->> 'dias')::int = 3
             then 'OK     bot_resumo devolve o historico de planos' else 'FALHOU bot_resumo: ' || coalesce((v_json -> 'metas')::text, 'sem campo') end || E'\n';
  r := r || case when (v_json ->> 'meta')::int = 3 then 'OK     bot_resumo continua a devolver a meta atual' else 'FALHOU meta atual' end || E'\n';

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
