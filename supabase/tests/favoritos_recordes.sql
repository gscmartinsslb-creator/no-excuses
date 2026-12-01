-- ===========================================================================
-- Teste das frases favoritas e do histórico de cargas (Fase 5)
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
  v_bool boolean;
  v_peso numeric;
  v_reps integer;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== UTILIZADOR A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  perform public.add_favorite_quote('q1');
  select count(*) into n from public.favorite_quotes;
  r := r || case when n = 1 then 'OK     A guarda uma frase favorita' else 'FALHOU guardar: ' || n end || E'\n';

  perform public.add_favorite_quote('q1');
  select count(*) into n from public.favorite_quotes;
  r := r || case when n = 1 then 'OK     guardar a mesma frase duas vezes nao duplica' else 'FALHOU duplicou: ' || n end || E'\n';

  begin perform public.add_favorite_quote('x1');
    r := r || E'FALHOU identificador invalido aceite (x1)\n';
  exception when sqlstate '22023' then r := r || E'OK     identificador invalido recusado (x1)\n'; end;
  begin perform public.add_favorite_quote('q99999');
    r := r || E'FALHOU identificador demasiado longo aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     identificador demasiado longo recusado\n'; end;
  begin perform public.add_favorite_quote(null);
    r := r || E'FALHOU identificador nulo aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     identificador nulo recusado\n'; end;
  begin insert into public.favorite_quotes (quote_id) values ('q1; drop table x');
    r := r || E'FALHOU a tabela aceitou texto estranho\n';
  exception when sqlstate '23514' then r := r || E'OK     a propria tabela recusa texto estranho\n'; end;

  select public.remove_favorite_quote('q1') into v_bool;
  r := r || case when v_bool then 'OK     A tira uma frase das favoritas' else 'FALHOU remover' end || E'\n';
  select public.remove_favorite_quote('q1') into v_bool;
  r := r || case when not v_bool then 'OK     remover outra vez devolve falso' else 'FALHOU removeu duas vezes' end || E'\n';

  perform public.add_favorite_quote('q1');

  -- Histórico de cargas de A: supino em dois dias (série mais pesada conta), prancha sem carga
  perform public.log_set(current_date - 3, 'supino-plano', 1, 8, 60, 'Empurrar');
  perform public.log_set(current_date - 3, 'supino-plano', 2, 5, 70, 'Empurrar');
  perform public.log_set(current_date - 3, 'prancha', 1, 40, 0, 'Empurrar');
  perform public.log_set(current_date - 1, 'supino-plano', 1, 8, 65, 'Empurrar');

  select count(*) into n from public.weight_history();
  r := r || case when n = 2 then 'OK     historico de cargas: 1 linha por exercicio e treino (2)' else 'FALHOU linhas: ' || n end || E'\n';

  select best_weight, best_reps into v_peso, v_reps from public.weight_history() where workout_date = current_date - 3;
  r := r || case when v_peso = 70 and v_reps = 5 then 'OK     conta a serie mais pesada do treino (70 kg x 5)' else 'FALHOU melhor: ' || v_peso || 'x' || v_reps end || E'\n';

  select count(*) into n from public.weight_history() where exercise_key = 'prancha';
  r := r || case when n = 0 then 'OK     series sem carga ficam de fora' else 'FALHOU prancha apareceu' end || E'\n';

  reset role;

  -- ===== UTILIZADOR B =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.favorite_quotes;
  r := r || case when n = 0 then 'OK     B nao ve as favoritas de A' else 'FALHOU B ve ' || n end || E'\n';

  select public.remove_favorite_quote('q1') into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue remover favoritas de A' else 'FALHOU B removeu' end || E'\n';

  begin insert into public.favorite_quotes (user_id, quote_id) values (a, 'q2');
    r := r || E'FALHOU B guardou uma favorita em nome de A\n';
  exception when sqlstate '42501' then r := r || E'OK     B nao consegue guardar favoritas em nome de A\n'; end;

  select count(*) into n from public.weight_history();
  r := r || case when n = 0 then 'OK     B nao ve o historico de cargas de A' else 'FALHOU B ve cargas: ' || n end || E'\n';

  reset role;

  select count(*) into n from public.favorite_quotes where user_id = a;
  r := r || case when n = 1 then 'OK     as favoritas de A continuam intactas (1)' else 'FALHOU A tem ' || n end || E'\n';

  -- ===== Limite de 200 =====
  insert into public.favorite_quotes (user_id, quote_id)
    select a, 'q' || g from generate_series(2, 200) g;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.add_favorite_quote('q201');
    r := r || E'FALHOU limite de 200 favoritas ignorado\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 200 favoritas por pessoa\n'; end;
  begin insert into public.favorite_quotes (quote_id) values ('q202');
    r := r || E'FALHOU limite ignorado ao escrever direto na tabela\n';
  exception when sqlstate '54000' then r := r || E'OK     o limite vale tambem para escritas diretas\n'; end;
  reset role;

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.add_favorite_quote('q5');
    r := r || E'FALHOU visitante guardou favorita\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode guardar favoritas\n'; end;
  begin perform 1 from public.favorite_quotes;
    r := r || E'FALHOU visitante le favoritas\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le favoritas\n'; end;
  begin perform 1 from public.weight_history();
    r := r || E'FALHOU visitante le o historico de cargas\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le o historico de cargas\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
