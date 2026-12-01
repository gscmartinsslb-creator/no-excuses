-- ===========================================================================
-- Teste dos direitos RGPD (Fase 9A): exportar, apagar dados do corpo, apagar conta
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
  j jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- Dados de corpo e consentimento para A e B (como o questionário faz)
  update public.profiles set age = 30, height_cm = 180, weight_kg = 80, sex = 'masculino', body_data_consent_at = now() where id in (a, b);
  insert into public.nutrition_goals (user_id, calories, protein_g) values (a, 2500, 160), (b, 2000, 120);
  insert into public.favorite_quotes (user_id, quote_id) values (a, 'q1'), (b, 'q2');

  -- ===== sem sessão =====
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform public.export_my_data();
    r := r || E'FALHOU anon exportou\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao exporta\n'; end;
  begin perform public.delete_my_account();
    r := r || E'FALHOU anon apagou conta\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao apaga conta\n'; end;
  reset role;

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  j := public.export_my_data();
  r := r || case when (j->'perfil'->>'age')::int = 30 and jsonb_array_length(j->'frases_favoritas') = 1
                  and (j->'metas_de_nutricao'->>'calories')::int = 2500
                 then 'OK     A exporta os seus dados' else 'FALHOU exportar A' end || E'\n';
  r := r || case when j::text not like '%b@teste.local%' and not (j->'frases_favoritas') @> '[{"quote_id":"q2"}]'
                 then 'OK     a exportacao de A nao tem dados de B' else 'FALHOU exportacao mistura B' end || E'\n';
  r := r || case when j::text not like '%"user_id"%' then 'OK     a exportacao nao repete identificadores internos' else 'FALHOU user_id na exportacao' end || E'\n';

  perform public.delete_body_data();
  select count(*) into n from public.profiles where age is null and height_cm is null and weight_kg is null and sex is null and body_data_consent_at is null;
  r := r || case when n = 1 then 'OK     A apaga os dados do corpo' else 'FALHOU apagar corpo ' || n end || E'\n';
  select count(*) into n from public.nutrition_goals;
  r := r || case when n = 1 then 'OK     apagar o corpo mantem o resto da conta' else 'FALHOU corpo apagou o resto' end || E'\n';

  perform public.delete_body_data(); -- repetir nao e erro
  r := r || E'OK     apagar o corpo duas vezes nao falha\n';

  perform public.delete_my_account();
  reset role;
  select count(*) into n from auth.users where id = a;
  r := r || case when n = 0 then 'OK     A apaga a conta' else 'FALHOU conta de A existe' end || E'\n';
  select count(*) into n from public.profiles where id = a;
  select n + count(*) into n from public.nutrition_goals where user_id = a;
  select n + count(*) into n from public.favorite_quotes where user_id = a;
  r := r || case when n = 0 then 'OK     apagar a conta apaga tudo de A em cascata' else 'FALHOU restos de A ' || n end || E'\n';

  select count(*) into n from auth.users where id = b;
  select n + count(*) into n from public.nutrition_goals where user_id = b;
  select n + count(*) into n from public.favorite_quotes where user_id = b;
  r := r || case when n = 3 then 'OK     apagar A nao toca em B' else 'FALHOU B afetado ' || n end || E'\n';

  raise exception E'\n%', r;
end $$;
