-- ===========================================================================
-- Teste das sugestões guardadas na base (2026-12-04, migração 20261218_sugestoes_na_base.sql).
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
  v_linha record;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== A envia =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_feedback('problema', '  O botão de guardar não responde.  ',
    jsonb_build_object('versao', 'v1', 'largura', 390, 'userAgent', E'Android\nChrome'));
  reset role;
  select * into v_linha from public.feedback_messages where user_id = a;
  r := r || case when v_linha.body = 'O botão de guardar não responde.' and v_linha.kind = 'problema'
                   and v_linha.app_version = 'v1' and v_linha.screen_width = 390 and v_linha.user_agent = 'Android Chrome'
                 then 'OK     send_feedback guarda o texto (sem espacos nas pontas) e o contexto'
                 else 'FALHOU linha: ' || coalesce(row_to_json(v_linha)::text, 'nenhuma') end || E'\n';

  -- ===== Validação =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.send_feedback('problema', 'curto', '{}');
    r := r || E'FALHOU aceitou texto curto\n';
  exception when sqlstate '22023' then r := r || E'OK     recusa texto com menos de 10 caracteres\n'; end;
  begin perform public.send_feedback('problema', repeat('x', 2001), '{}');
    r := r || E'FALHOU aceitou texto longo\n';
  exception when sqlstate '22023' then r := r || E'OK     recusa texto com mais de 2000 caracteres\n'; end;
  begin perform public.send_feedback('outra', 'Texto suficientemente longo.', '{}');
    r := r || E'FALHOU aceitou tipo invalido\n';
  exception when sqlstate '22023' then r := r || E'OK     recusa um tipo que nao existe\n'; end;
  -- Contexto estranho (largura em texto, contexto que não é objeto) não impede o envio.
  perform public.send_feedback('sugestao', 'Contexto estranho mas texto bom.', jsonb_build_object('largura', 'muito'));
  perform public.send_feedback('sugestao', 'Contexto que nao e objeto.', '[1,2]'::jsonb);
  reset role;
  select count(*) into n from public.feedback_messages where user_id = a and screen_width is null;
  r := r || case when n = 2 then 'OK     contexto invalido fica vazio e a sugestao entra' else 'FALHOU sem largura: ' || n end || E'\n';

  -- ===== Limite de 5 em 24 h =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.send_feedback('sugestao', 'Quarta mensagem de hoje.', '{}');
  perform public.send_feedback('sugestao', 'Quinta mensagem de hoje.', '{}');
  begin perform public.send_feedback('sugestao', 'Sexta mensagem de hoje.', '{}');
    r := r || E'FALHOU aceitou a 6.a em 24 h\n';
  exception when sqlstate '54000' then r := r || E'OK     a 6.a mensagem em 24 h e recusada\n'; end;
  reset role;
  update public.feedback_messages set created_at = now() - interval '25 hours' where user_id = a;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.send_feedback('sugestao', 'Passadas 24 horas posso outra vez.', '{}');
    r := r || E'OK     mensagens com mais de 24 h nao contam\n';
  exception when others then r := r || 'FALHOU janela de 24 h: ' || sqlerrm || E'\n'; end;

  -- ===== Leitura e escrita diretas =====
  select count(*) into n from public.feedback_messages;
  r := r || case when n = 6 then 'OK     a pessoa le as suas sugestoes' else 'FALHOU ve: ' || n end || E'\n';
  begin insert into public.feedback_messages (user_id, kind, body) values (a, 'sugestao', 'Escrita direta na tabela.');
    r := r || E'FALHOU authenticated escreveu na tabela\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao escreve diretamente na tabela\n'; end;
  begin delete from public.feedback_messages;
    r := r || E'FALHOU authenticated apagou\n';
  exception when sqlstate '42501' then r := r || E'OK     quem usa o site nao apaga sugestoes\n'; end;
  select public.export_my_data() into v_json;
  r := r || case when jsonb_array_length(v_json -> 'sugestoes') = 6 and (v_json -> 'sugestoes' -> 0) ? 'body'
                   and not ((v_json -> 'sugestoes' -> 0) ? 'user_id')
                 then 'OK     descarregar os meus dados inclui as sugestoes (sem ids internos)'
                 else 'FALHOU export: ' || coalesce((v_json -> 'sugestoes')::text, 'sem campo') end || E'\n';
  reset role;

  -- ===== B não vê as de A =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.feedback_messages;
  r := r || case when n = 0 then 'OK     outra pessoa nao ve as sugestoes de A' else 'FALHOU B ve: ' || n end || E'\n';
  reset role;

  -- ===== Visitante =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform 1 from public.feedback_messages;
    r := r || E'FALHOU visitante le a tabela\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le a tabela\n'; end;
  begin perform public.send_feedback('sugestao', 'Visitante a tentar enviar.', '{}');
    r := r || E'FALHOU visitante enviou\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao envia sugestoes\n'; end;
  reset role;

  -- Apagar a conta apaga as sugestões (cascata).
  delete from auth.users where id = a;
  select count(*) into n from public.feedback_messages where user_id = a;
  r := r || case when n = 0 then 'OK     apagar a conta apaga as sugestoes' else 'FALHOU ficaram: ' || n end || E'\n';

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
