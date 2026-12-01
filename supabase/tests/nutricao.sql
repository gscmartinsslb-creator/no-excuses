-- ===========================================================================
-- Teste das metas e do registo de comida (Fase 6A)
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
  v_id uuid;
  v_bool boolean;
  v_cal integer;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  perform public.save_nutrition_goals(2400, 150);
  perform public.save_nutrition_goals(2500, 160);
  select calories into v_cal from public.nutrition_goals;
  select count(*) into n from public.nutrition_goals;
  r := r || case when n = 1 and v_cal = 2500 then 'OK     metas: guardar outra vez altera, nao duplica' else 'FALHOU metas ' || n || '/' || coalesce(v_cal, -1) end || E'\n';

  begin perform public.save_nutrition_goals(500, 150);
    r := r || E'FALHOU calorias demasiado baixas aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     calorias fora dos limites recusadas\n'; end;
  begin perform public.save_nutrition_goals(2500, 5);
    r := r || E'FALHOU proteina demasiado baixa aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     proteina fora dos limites recusada\n'; end;

  select public.add_food_log(current_date, 'almoco', '  Frango grelhado  ', 150, 248, 46.5) into v_id;
  r := r || case when v_id is not null then 'OK     A regista um alimento' else 'FALHOU registar' end || E'\n';
  select count(*) into n from public.food_logs where name = 'Frango grelhado';
  r := r || case when n = 1 then 'OK     o nome fica sem espacos a mais' else 'FALHOU nome' end || E'\n';

  perform public.add_food_log(current_date, 'outros', 'Barra', null, 0, 0); -- sem gramas e zeros sao validos
  r := r || E'OK     gramas opcionais e valores a zero aceites\n';

  begin perform public.add_food_log(current_date, 'ceia', 'x', 1, 1, 1);
    r := r || E'FALHOU refeicao inventada aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     refeicao inventada recusada\n'; end;
  begin perform public.add_food_log(current_date, 'almoco', '   ', 1, 1, 1);
    r := r || E'FALHOU nome vazio aceite\n';
  exception when sqlstate '23514' then r := r || E'OK     nome vazio recusado\n'; end;
  begin perform public.add_food_log(current_date, 'almoco', 'x', 1, -5, 1);
    r := r || E'FALHOU calorias negativas aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     calorias negativas recusadas\n'; end;
  begin perform public.add_food_log(current_date, 'almoco', 'x', 0, 1, 1);
    r := r || E'FALHOU 0 gramas aceites\n';
  exception when sqlstate '23514' then r := r || E'OK     0 gramas recusados\n'; end;
  begin perform public.add_food_log(current_date - 30, 'almoco', 'x', 1, 1, 1);
    r := r || E'FALHOU data antiga aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     data com mais de 7 dias recusada\n'; end;
  begin perform public.add_food_log(current_date + 5, 'almoco', 'x', 1, 1, 1);
    r := r || E'FALHOU data futura aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     data futura recusada\n'; end;

  -- ===== B =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;

  select count(*) into n from public.food_logs;
  r := r || case when n = 0 then 'OK     B nao ve a comida de A' else 'FALHOU B ve ' || n end || E'\n';
  select count(*) into n from public.nutrition_goals;
  r := r || case when n = 0 then 'OK     B nao ve as metas de A' else 'FALHOU B ve metas' end || E'\n';
  select public.delete_food_log(v_id) into v_bool;
  r := r || case when not v_bool then 'OK     B nao consegue apagar comida de A' else 'FALHOU B apagou' end || E'\n';
  begin insert into public.food_logs (user_id, log_date, meal, name, calories, protein_g) values (a, current_date, 'almoco', 'Falso', 1, 1);
    r := r || E'FALHOU B registou comida em nome de A\n';
  exception when sqlstate '42501' then r := r || E'OK     B nao consegue registar comida em nome de A\n'; end;
  begin insert into public.nutrition_goals (user_id, calories, protein_g) values (a, 2000, 100);
    r := r || E'FALHOU B definiu metas em nome de A\n';
  exception when sqlstate '42501' or sqlstate '23505' then r := r || E'OK     B nao consegue definir metas em nome de A\n'; end;
  update public.nutrition_goals set calories = 1000;
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao altera as metas de A' else 'FALHOU B alterou metas' end || E'\n';

  -- ===== A outra vez: apagar e limite de 60 =====
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select public.delete_food_log(v_id) into v_bool;
  r := r || case when v_bool then 'OK     A apaga o seu alimento' else 'FALHOU A nao apagou' end || E'\n';
  select public.delete_food_log(v_id) into v_bool;
  r := r || case when not v_bool then 'OK     apagar outra vez devolve falso' else 'FALHOU apagou duas vezes' end || E'\n';
  select calories into v_cal from public.nutrition_goals;
  r := r || case when v_cal = 2500 then 'OK     as metas de A continuam intactas' else 'FALHOU metas mudaram' end || E'\n';

  reset role;
  insert into public.food_logs (user_id, log_date, meal, name, calories, protein_g)
    select a, current_date, 'outros', 'Enchimento ' || g, 1, 0 from generate_series(1, 60) g;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin perform public.add_food_log(current_date, 'outros', 'Um a mais', 1, 1, 1);
    r := r || E'FALHOU limite de 60 por dia ignorado\n';
  exception when sqlstate '54000' then r := r || E'OK     no maximo 60 alimentos por dia\n'; end;
  reset role;

  -- ===== VISITANTE =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.add_food_log(current_date, 'almoco', 'x', 1, 1, 1);
    r := r || E'FALHOU visitante registou comida\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode registar comida\n'; end;
  begin perform 1 from public.food_logs;
    r := r || E'FALHOU visitante le comida\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le comida\n'; end;
  begin perform 1 from public.nutrition_goals;
    r := r || E'FALHOU visitante le metas\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le metas\n'; end;
  reset role;

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
