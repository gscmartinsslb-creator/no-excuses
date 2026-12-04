-- ===========================================================================
-- Teste das sugestões (2026-12-04): só a hora de cada envio fica na base; só o servidor escreve.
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
  v_json jsonb;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- O servidor (service_role/postgres) regista os envios.
  insert into public.feedback_log (user_id) values (a), (a), (b);

  select count(*) into n from information_schema.columns
   where table_schema = 'public' and table_name = 'feedback_log' and column_name not in ('id', 'user_id', 'created_at');
  r := r || case when n = 0 then 'OK     feedback_log nao tem colunas para o texto' else 'FALHOU colunas a mais: ' || n end || E'\n';

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.feedback_log;
  r := r || case when n = 2 then 'OK     cada pessoa so ve os seus envios' else 'FALHOU ve: ' || n end || E'\n';
  begin insert into public.feedback_log (user_id) values (a);
    r := r || E'FALHOU authenticated escreveu em feedback_log\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao escreve em feedback_log\n'; end;
  begin delete from public.feedback_log;
    r := r || E'FALHOU authenticated apagou de feedback_log\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao apaga de feedback_log\n'; end;
  select public.export_my_data() into v_json;
  r := r || case when jsonb_array_length(v_json -> 'sugestoes_enviadas') = 2 then 'OK     descarregar os meus dados inclui as horas das sugestoes' else 'FALHOU export: ' || coalesce((v_json -> 'sugestoes_enviadas')::text, 'sem campo') end || E'\n';
  reset role;

  -- ===== Visitante =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform 1 from public.feedback_log;
    r := r || E'FALHOU visitante le feedback_log\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le feedback_log\n'; end;
  reset role;

  -- ===== Reservar um lugar antes de enviar (limite de 5 em 24 h, à prova de pedidos em simultâneo) =====
  -- A já tem 2 envios: pode reservar mais 3; a 4.ª reserva é recusada (null) e não deixa linha.
  select count(*) into n from (select public.reserve_feedback_slot(a) as id from generate_series(1, 4)) x where x.id is not null;
  r := r || case when n = 3 then 'OK     reserve_feedback_slot deixa chegar a 5 e recusa a 6.a' else 'FALHOU reservas aceites: ' || n end || E'\n';
  select count(*) into n from public.feedback_log where user_id = a;
  r := r || case when n = 5 then 'OK     a reserva recusada nao fica na tabela' else 'FALHOU linhas: ' || n end || E'\n';
  -- Se o email falhar, liberta-se o lugar e volta a dar.
  perform public.release_feedback_slot((select max(id) from public.feedback_log where user_id = a), a);
  r := r || case when public.reserve_feedback_slot(a) is not null then 'OK     libertar um lugar deixa enviar outra vez' else 'FALHOU depois de libertar' end || E'\n';
  -- Envios com mais de 24 h já não contam.
  update public.feedback_log set created_at = now() - interval '25 hours' where user_id = a;
  r := r || case when public.reserve_feedback_slot(a) is not null then 'OK     envios com mais de 24 h nao contam' else 'FALHOU janela de 24 h' end || E'\n';
  -- Libertar só apaga um lugar da própria pessoa.
  perform public.release_feedback_slot((select max(id) from public.feedback_log where user_id = a), b);
  select count(*) into n from public.feedback_log where user_id = a and created_at > now() - interval '1 hour';
  r := r || case when n = 1 then 'OK     libertar com outra pessoa nao apaga nada' else 'FALHOU apagou: ' || n end || E'\n';
  -- Quem usa o site não pode reservar nem libertar (só o servidor).
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.reserve_feedback_slot(a);
    r := r || E'FALHOU authenticated reservou\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao reserva lugares\n'; end;
  begin perform public.release_feedback_slot(1, a);
    r := r || E'FALHOU authenticated libertou\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao liberta lugares\n'; end;
  reset role;

  -- Apagar a conta apaga os envios (cascata).
  delete from auth.users where id = b;
  select count(*) into n from public.feedback_log where user_id = b;
  r := r || case when n = 0 then 'OK     apagar a conta apaga os envios' else 'FALHOU ficaram: ' || n end || E'\n';

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
