-- ===========================================================================
-- Teste do lembrete de ir dormir (due_reminders, tipo 'deitar', e save_bedtime_reminder)
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- Termina SEMPRE com um erro de propósito para reverter tudo; a mensagem é o relatório.
-- Todas as linhas devem começar por "OK". "FALHOU" significa um problema a corrigir.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  tipo text;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now()),
         (c, inst, 'authenticated', 'authenticated', 'c@teste.local', '{"display_name":"C"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- A: telemóvel registado. B: telemóvel registado mas lembrete desligado. C: lembrete ligado mas sem telemóvel.
  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (a, 'https://exemplo.test/a', repeat('p', 30), repeat('a', 12)),
         (b, 'https://exemplo.test/b', repeat('p', 30), repeat('a', 12));

  -- ===== guardar (como A) =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.save_bedtime_reminder(true, 1380); -- 23:00
  select count(*) into n from public.reminder_settings where bedtime and bedtime_minute = 1380;
  r := r || case when n = 1 then 'OK     A guarda o lembrete de deitar (cria as definicoes se nao existiam)' else 'FALHOU guardar ' || n end || E'\n';
  begin perform public.save_bedtime_reminder(true, 1381);
    r := r || E'FALHOU aceitou hora fora de 15 em 15\n';
  exception when check_violation then r := r || E'OK     hora que nao e de 15 em 15 minutos e recusada\n'; end;
  begin perform public.save_bedtime_reminder(true, 1500);
    r := r || E'FALHOU aceitou hora acima de 24h\n';
  exception when check_violation then r := r || E'OK     hora acima de 24 horas e recusada\n'; end;
  reset role;

  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform public.save_bedtime_reminder(true, 1380);
    r := r || E'FALHOU anon guardou\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao guarda\n'; end;
  reset role;

  insert into public.reminder_settings (user_id, bedtime, bedtime_minute) values (b, false, 1380), (c, true, 1380);

  -- ===== quem recebe o lembrete =====
  select count(*) into n from public.due_reminders('2026-12-02 23:05:00+00');
  r := r || case when n = 1 then 'OK     as 23:05 so A recebe (B esta desligado, C nao tem telemovel)' else 'FALHOU destinatarios ' || n end || E'\n';
  select count(*) into n from public.bedtime_log where user_id = a and day = date '2026-12-02';
  r := r || case when n = 1 then 'OK     fica registado que o de hoje foi enviado' else 'FALHOU registo ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-02 23:10:00+00');
  r := r || case when n = 0 then 'OK     nao repete no mesmo dia' else 'FALHOU repetiu ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-03 23:05:00+00');
  r := r || case when n = 1 then 'OK     no dia seguinte volta a avisar' else 'FALHOU dia seguinte ' || n end || E'\n';

  delete from public.bedtime_log;
  select count(*) into n from public.due_reminders('2026-12-04 22:50:00+00');
  r := r || case when n = 0 then 'OK     antes da hora nao avisa' else 'FALHOU cedo ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-04 23:20:00+00');
  r := r || case when n = 0 then 'OK     depois da janela de 15 minutos nao avisa' else 'FALHOU tarde ' || n end || E'\n';
  select count(*) into n from public.due_reminders('2026-12-04 23:00:00+00');
  r := r || case when n = 1 then 'OK     na hora certa avisa' else 'FALHOU hora certa ' || n end || E'\n';

  select d.kind into tipo from public.due_reminders('2026-12-05 23:00:00+00') d limit 1;
  r := r || case when tipo = 'deitar' then 'OK     o tipo do aviso e deitar' else 'FALHOU tipo ' || coalesce(tipo, 'nulo') end || E'\n';

  -- Verao: 23:00 de Lisboa e 22:00 UTC.
  delete from public.bedtime_log;
  select count(*) into n from public.due_reminders('2026-07-10 22:05:00+00');
  r := r || case when n = 1 then 'OK     no verao usa a hora de Lisboa (22:05 UTC = 23:05)' else 'FALHOU verao ' || n end || E'\n';

  -- Meia-noite
  update public.reminder_settings set bedtime_minute = 0 where user_id = a;
  delete from public.bedtime_log;
  select count(*) into n from public.due_reminders('2026-12-06 00:05:00+00');
  r := r || case when n = 1 then 'OK     lembrete as 00:00 funciona' else 'FALHOU meia-noite ' || n end || E'\n';

  -- Apagar a conta apaga o registo
  delete from auth.users where id = a;
  select count(*) into n from public.bedtime_log where user_id = a;
  r := r || case when n = 0 then 'OK     apagar a conta apaga o registo do lembrete' else 'FALHOU restos ' || n end || E'\n';

  raise exception E'\n%', r;
end $$;
