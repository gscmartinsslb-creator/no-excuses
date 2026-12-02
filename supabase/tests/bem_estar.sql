-- ===========================================================================
-- Teste das abas de bem-estar (Sono, Corpo, Diário) e do teste grátis de 7 dias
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

  -- ===== sem sessão =====
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform public.save_sleep(current_date, '23:00', '07:00', 4);
    r := r || E'FALHOU anon guardou sono\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao guarda sono\n'; end;
  begin perform public.my_access();
    r := r || E'FALHOU anon leu o acesso\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao le o acesso\n'; end;
  reset role;

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  j := public.my_access();
  r := r || case when (j->>'has_access')::boolean and not (j->>'paywall_active')::boolean and not (j->>'wellbeing_consent')::boolean
                      and (j->>'trial_ends_at')::timestamptz > now() + interval '6 days'
                 then 'OK     conta nova: 7 dias de teste, sem bloqueio, sem consentimento' else 'FALHOU acesso inicial ' || j::text end || E'\n';

  begin perform public.save_sleep(current_date, '23:00', '07:00', 4);
    r := r || E'FALHOU guardou sem consentimento\n';
  exception when insufficient_privilege then r := r || E'OK     sem consentimento nao guarda\n'; end;

  perform public.give_wellbeing_consent();
  perform public.give_wellbeing_consent(); -- repetir nao e erro
  r := r || case when (public.my_access()->>'wellbeing_consent')::boolean then 'OK     consentimento dado (e repetir nao falha)' else 'FALHOU consentimento' end || E'\n';

  perform public.save_sleep(current_date, '23:00', '07:00', 4);
  select minutes into n from public.sleep_logs where sleep_date = current_date;
  r := r || case when n = 480 then 'OK     sono: 23:00 a 07:00 = 480 minutos (passa a meia-noite)' else 'FALHOU minutos ' || coalesce(n::text, 'null') end || E'\n';
  perform public.save_sleep(current_date, '00:30', '07:30', 5);
  select count(*) into n from public.sleep_logs;
  r := r || case when n = 1 and (select minutes from public.sleep_logs) = 420 and (select quality from public.sleep_logs) = 5
                 then 'OK     guardar o mesmo dia atualiza (nao duplica)' else 'FALHOU atualizar sono' end || E'\n';

  begin perform public.save_sleep(current_date, '07:00', '07:00', 3);
    r := r || E'FALHOU aceitou duracao zero\n';
  exception when sqlstate '22023' then r := r || E'OK     duracao zero e recusada\n'; end;
  begin perform public.save_sleep(current_date - 40, '23:00', '07:00', 3);
    r := r || E'FALHOU aceitou data antiga\n';
  exception when sqlstate '22023' then r := r || E'OK     data com mais de 30 dias e recusada\n'; end;
  begin perform public.save_sleep(current_date - 1, '23:00', '07:00', 6);
    r := r || E'FALHOU aceitou qualidade 6\n';
  exception when check_violation then r := r || E'OK     qualidade fora de 1 a 5 e recusada\n'; end;

  perform public.save_body(current_date, 78.4, 85);
  perform public.save_body(current_date, 78.0, null);
  select count(*) into n from public.body_logs where weight_kg = 78.0 and waist_cm is null;
  r := r || case when n = 1 and (select count(*) from public.body_logs) = 1 then 'OK     corpo: guarda e atualiza o dia' else 'FALHOU corpo' end || E'\n';
  begin perform public.save_body(current_date - 1, 5, null);
    r := r || E'FALHOU aceitou 5 kg\n';
  exception when check_violation then r := r || E'OK     peso absurdo e recusado\n'; end;

  perform public.save_journal(current_date, 4, 3, '  Dia bom  ');
  select count(*) into n from public.journal_logs where note = 'Dia bom' and energy = 4 and mood = 3;
  r := r || case when n = 1 then 'OK     diario: guarda a nota sem espacos a mais' else 'FALHOU diario' end || E'\n';
  begin perform public.save_journal(current_date - 1, 3, 3, repeat('x', 501));
    r := r || E'FALHOU aceitou nota de 501 letras\n';
  exception when check_violation then r := r || E'OK     nota com mais de 500 letras e recusada\n'; end;
  reset role;

  -- ===== B nao ve nem mexe nos dados de A =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select (select count(*) from public.sleep_logs) + (select count(*) from public.body_logs)
       + (select count(*) from public.journal_logs) + (select count(*) from public.wellbeing_consent) into n;
  r := r || case when n = 0 then 'OK     B nao ve nada de A' else 'FALHOU B ve dados de A ' || n end || E'\n';
  r := r || case when not public.delete_wellbeing_entry('sono', current_date) then 'OK     B nao apaga o sono de A' else 'FALHOU B apagou' end || E'\n';
  begin perform public.save_sleep(current_date, '23:00', '07:00', 4);
    r := r || E'FALHOU B guardou sem consentimento\n';
  exception when insufficient_privilege then r := r || E'OK     B sem consentimento nao guarda (o de A nao conta)\n'; end;
  reset role;

  -- ===== interruptor do pagamento =====
  update public.app_config set paywall_active = true;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.save_sleep(current_date - 1, '23:00', '07:00', 3); -- ainda dentro dos 7 dias
  r := r || E'OK     com o interruptor ligado, quem esta nos 7 dias continua a guardar\n';
  reset role;

  update public.profiles set created_at = now() - interval '10 days' where id = a;
  set local role authenticated;
  j := public.my_access();
  r := r || case when not (j->>'has_access')::boolean and (j->>'paywall_active')::boolean
                 then 'OK     passados os 7 dias, com o interruptor ligado, deixa de haver acesso' else 'FALHOU sem acesso ' || j::text end || E'\n';
  begin perform public.save_sleep(current_date - 2, '23:00', '07:00', 3);
    r := r || E'FALHOU guardou sem acesso\n';
  exception when insufficient_privilege then r := r || E'OK     sem acesso nao guarda\n'; end;
  select count(*) into n from public.sleep_logs;
  r := r || case when n = 2 then 'OK     sem acesso continua a poder ler os seus dados' else 'FALHOU leitura sem acesso ' || n end || E'\n';
  r := r || case when public.delete_wellbeing_entry('sono', current_date - 1) then 'OK     sem acesso continua a poder apagar entradas' else 'FALHOU apagar sem acesso' end || E'\n';
  reset role;

  update public.app_config set paywall_active = false;
  set local role authenticated;
  perform public.save_sleep(current_date - 2, '23:00', '07:00', 3);
  r := r || E'OK     com o interruptor desligado ninguem e bloqueado, mesmo passados os 7 dias\n';

  -- ===== exportar, apagar corpo, retirar consentimento =====
  j := public.export_my_data();
  r := r || case when jsonb_array_length(j->'sono') = 2 and jsonb_array_length(j->'peso_e_medidas') = 1
                      and jsonb_array_length(j->'diario') = 1 and j->'consentimento_bem_estar' is not null
                      and j::text not like '%"user_id"%'
                 then 'OK     a exportacao inclui sono, peso, diario e consentimento' else 'FALHOU exportacao ' || left(j::text, 200) end || E'\n';

  perform public.delete_body_data();
  r := r || case when (select count(*) from public.body_logs) = 0 and (select count(*) from public.sleep_logs) = 2
                 then 'OK     apagar os dados do corpo apaga o peso e deixa o sono' else 'FALHOU apagar corpo' end || E'\n';

  perform public.withdraw_wellbeing();
  select (select count(*) from public.sleep_logs) + (select count(*) from public.journal_logs)
       + (select count(*) from public.wellbeing_consent) into n;
  r := r || case when n = 0 then 'OK     retirar o consentimento apaga sono, diario e consentimento' else 'FALHOU retirar ' || n end || E'\n';
  reset role;

  -- ===== apagar a conta apaga tudo =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.give_wellbeing_consent();
  perform public.save_sleep(current_date, '23:00', '07:00', 4);
  perform public.delete_my_account();
  reset role;
  select (select count(*) from public.sleep_logs where user_id = a) + (select count(*) from public.wellbeing_consent where user_id = a) into n;
  r := r || case when n = 0 then 'OK     apagar a conta apaga o bem-estar em cascata' else 'FALHOU restos ' || n end || E'\n';

  raise exception E'\n%', r;
end $$;
