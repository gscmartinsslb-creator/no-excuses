-- ===========================================================================
-- Teste das notas por exercício e das séries por músculo (Fase 3)
-- Como correr: colar com execute_sql. Termina SEMPRE com um erro de propósito (reverte tudo).
-- Todas as linhas devem começar por "OK".
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  t text;
  v_ex uuid;
  v_peito integer;
  v_costas integer;
  v_u integer;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"A"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"B"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- ===== A =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  perform public.save_exercise_note(current_date - 2, 'supino-plano', '  Banco na 3.ª marca  ');
  select note into t from public.day_notes(current_date - 2) where exercise_key = 'supino-plano';
  r := r || case when t = 'Banco na 3.ª marca' then 'OK     guarda a nota (sem espacos nas pontas)' else 'FALHOU nota: ' || coalesce(t, 'nula') end || E'\n';

  perform public.save_exercise_note(current_date - 2, 'supino-plano', 'Banco na 4.ª marca');
  select count(*) into n from public.exercise_notes;
  r := r || case when n = 1 then 'OK     reescrever a nota nao duplica' else 'FALHOU duplicou: ' || n end || E'\n';

  begin perform public.save_exercise_note(current_date - 2, 'supino-plano', repeat('x', 301));
    r := r || E'FALHOU nota com 301 caracteres aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     nota com mais de 300 caracteres recusada\n'; end;
  begin perform public.save_exercise_note(current_date + 5, 'supino-plano', 'x');
    r := r || E'FALHOU data futura aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     data futura recusada\n'; end;
  begin perform public.save_exercise_note(current_date - 1000, 'supino-plano', 'x');
    r := r || E'FALHOU data muito antiga aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     data com mais de 400 dias recusada\n'; end;
  begin perform public.save_exercise_note(current_date, '', 'x');
    r := r || E'FALHOU exercicio vazio aceite\n';
  exception when sqlstate '22023' then r := r || E'OK     exercicio vazio recusado\n'; end;

  perform public.save_exercise_note(current_date, 'supino-plano', 'Hoje foi leve');
  select note into t from public.last_notes(array['supino-plano'], current_date);
  r := r || case when t = 'Banco na 4.ª marca' then 'OK     last_notes devolve a nota mais recente ANTES da data' else 'FALHOU last_notes: ' || coalesce(t, 'nula') end || E'\n';

  perform public.save_exercise_note(current_date, 'supino-plano', '   ');
  select count(*) into n from public.exercise_notes where note_date = current_date;
  r := r || case when n = 0 then 'OK     texto vazio apaga a nota' else 'FALHOU nao apagou' end || E'\n';

  -- Séries por músculo: 3 de supino (peito) e 2 de remada (costas) esta semana; 1 exercício próprio de peito
  perform public.log_set(current_date, 'supino-plano', 1, 8, 60, 'X');
  perform public.log_set(current_date, 'supino-plano', 2, 8, 60, 'X');
  perform public.log_set(current_date, 'supino-plano', 3, 8, 60, 'X');
  select key into t from public.exercise_library where muscle_group = 'costas' limit 1;
  perform public.log_set(current_date, t, 1, 8, 40, 'X');
  perform public.log_set(current_date, t, 2, 8, 40, 'X');
  select coalesce(sum(sets), 0) into v_peito from public.weekly_muscle_sets(4) where muscle_group = 'peito';
  select coalesce(sum(sets), 0) into v_costas from public.weekly_muscle_sets(4) where muscle_group = 'costas';
  r := r || case when v_peito = 3 and v_costas = 2 then 'OK     weekly_muscle_sets conta as series por grupo' else format('FALHOU peito=%s costas=%s', v_peito, v_costas) end || E'\n';
  select count(distinct week_start) into n from public.weekly_muscle_sets(4);
  r := r || case when n = 1 then 'OK     so aparecem semanas com treino' else 'FALHOU semanas: ' || n end || E'\n';

  -- Exercício próprio de peito conta como peito
  insert into public.user_exercises (name, muscle_group) values ('Peito meu', 'peito') returning id into v_ex;
  perform public.log_set(current_date, 'u:' || v_ex::text, 1, 10, 20, 'X');
  select coalesce(sum(sets), 0) into v_u from public.weekly_muscle_sets(4) where muscle_group = 'peito';
  r := r || case when v_u = 4 then 'OK     exercicio proprio conta no grupo dele' else 'FALHOU proprio: ' || v_u end || E'\n';

  -- ===== B não vê nada de A =====
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.exercise_notes;
  r := r || case when n = 0 then 'OK     B nao ve notas de A (tabela)' else 'FALHOU B ve notas: ' || n end || E'\n';
  select count(*) into n from public.day_notes(current_date - 2);
  r := r || case when n = 0 then 'OK     B nao ve notas de A (funcao)' else 'FALHOU day_notes de B: ' || n end || E'\n';
  select count(*) into n from public.last_notes(array['supino-plano'], current_date + 1);
  r := r || case when n = 0 then 'OK     B nao ve last_notes de A' else 'FALHOU last_notes de B: ' || n end || E'\n';
  select count(*) into n from public.weekly_muscle_sets(8);
  r := r || case when n = 0 then 'OK     B nao ve series por musculo de A' else 'FALHOU series de B: ' || n end || E'\n';
  update public.exercise_notes set note = 'hack';
  get diagnostics n = row_count;
  r := r || case when n = 0 then 'OK     B nao altera notas de A' else 'FALHOU B alterou notas' end || E'\n';
  perform public.save_exercise_note(current_date - 2, 'supino-plano', 'nota do B');
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select note into t from public.day_notes(current_date - 2) where exercise_key = 'supino-plano';
  r := r || case when t = 'Banco na 4.ª marca' then 'OK     a nota de B nao mexeu na de A' else 'FALHOU nota de A: ' || coalesce(t, 'nula') end || E'\n';

  -- Exportar inclui as notas
  select jsonb_array_length(public.export_my_data() -> 'notas_dos_exercicios') into n;
  r := r || case when n = 1 then 'OK     exportar inclui as notas' else 'FALHOU exportar notas: ' || n end || E'\n';

  -- Visitante sem acesso
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform public.save_exercise_note(current_date, 'supino-plano', 'x');
    r := r || E'FALHOU visitante guardou nota\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao pode guardar notas\n'; end;
  begin perform 1 from public.weekly_muscle_sets(4);
    r := r || E'FALHOU visitante le series por musculo\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le series por musculo\n'; end;
  begin perform 1 from public.exercise_notes;
    r := r || E'FALHOU visitante le a tabela de notas\n';
  exception when sqlstate '42501' then r := r || E'OK     visitante nao le a tabela de notas\n'; end;
  reset role;

  -- Apagar a conta de A apaga as notas
  delete from auth.users where id = a;
  select count(*) into n from public.exercise_notes where user_id = a;
  r := r || case when n = 0 then 'OK     apagar a conta apaga as notas' else 'FALHOU notas ficaram' end || E'\n';

  raise exception E'RESULTADO DOS TESTES (tudo revertido):\n%', r;
end $$;
