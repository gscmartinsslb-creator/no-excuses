-- ===========================================================================
-- Teste do bot do Telegram (bot_resumo)
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- Termina SEMPRE com um erro de propósito para reverter tudo; a mensagem é o relatório.
-- Todas as linhas devem começar por "OK". "FALHOU" significa um problema a corrigir.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  plano uuid := gen_random_uuid();
  dia uuid := gen_random_uuid();
  hoje date := (now() at time zone 'Europe/Lisbon')::date;
  iso integer := extract(isodow from (now() at time zone 'Europe/Lisbon'))::integer;
  r text := '';
  j jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- A é a pessoa ligada ao bot (dentro desta transação; no fim tudo reverte).
  insert into public.bot_config (id, user_id, secret) values (1, a, 'segredo-de-teste')
  on conflict (id) do update set user_id = excluded.user_id, secret = excluded.secret;

  insert into public.plans (id, user_id, days_per_week) values (plano, a, 3);
  insert into public.plan_days (id, plan_id, user_id, position, weekday, name, focus)
  values (dia, plano, a, 1, iso, 'Empurrar', 'Peito, ombros e tríceps');
  insert into public.plan_exercises (plan_day_id, user_id, position, exercise_key, sets, reps_min, reps_max, rest_seconds)
  select dia, a, 1, key, 4, 6, 8, 90 from public.exercise_library limit 1;
  insert into public.workouts (user_id, workout_date) values (a, hoje - 2), (a, hoje - 1), (b, hoje - 1);

  -- ===== segredo =====
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform public.bot_resumo('errado');
    r := r || E'FALHOU segredo errado aceite\n';
  exception when sqlstate '28000' then r := r || E'OK     segredo errado e recusado\n'; end;
  begin perform public.bot_resumo(null);
    r := r || E'FALHOU segredo vazio aceite\n';
  exception when sqlstate '28000' then r := r || E'OK     segredo vazio e recusado\n'; end;

  j := public.bot_resumo('segredo-de-teste');
  r := r || case when (j->>'hoje')::date = hoje and (j->>'meta')::int = 3
                 then 'OK     segredo certo devolve o resumo' else 'FALHOU resumo' end || E'\n';
  r := r || case when jsonb_array_length(j->'treinos') = 2 then 'OK     so os treinos de A (nao os de B)' else 'FALHOU treinos ' || (j->'treinos')::text end || E'\n';
  r := r || case when j->'dia'->>'nome' = 'Empurrar' and jsonb_array_length(j->'dia'->'exercicios') = 1
                      and (j->'dia'->'exercicios'->0->>'series')::int = 4 and j->'dia'->'exercicios'->0->>'nome' is not null
                 then 'OK     devolve o treino de hoje com exercicios' else 'FALHOU treino de hoje ' || j::text end || E'\n';
  r := r || case when j::text not like '%a@teste.local%' and j::text not like '%user_id%'
                 then 'OK     nao revela email nem identificadores' else 'FALHOU revela dados internos' end || E'\n';
  reset role;

  -- sem tabela legivel para anon/authenticated
  set local role anon;
  begin perform 1 from public.bot_config;
    r := r || E'FALHOU anon le bot_config\n';
  exception when insufficient_privilege then r := r || E'OK     anon nao le o segredo na tabela\n'; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform 1 from public.bot_config;
    r := r || E'FALHOU authenticated le bot_config\n';
  exception when insufficient_privilege then r := r || E'OK     utilizadores nao leem o segredo na tabela\n'; end;
  reset role;

  -- dia sem treino no plano
  update public.plan_days set weekday = case when iso = 7 then 1 else iso + 1 end where id = dia;
  set local role anon;
  j := public.bot_resumo('segredo-de-teste');
  reset role;
  r := r || case when j->'dia' = 'null'::jsonb or j->'dia' is null then 'OK     dia de descanso devolve dia nulo' else 'FALHOU descanso ' || j::text end || E'\n';

  raise exception E'\n%', r;
end $$;
