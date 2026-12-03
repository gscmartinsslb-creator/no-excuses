-- ===========================================================================
-- Teste de amigos e desafios (Fase 6): consentimento, códigos, pedidos, isolamento, desafios.
-- Como correr: colar no editor SQL do Supabase (ou pedir a quem usa o MCP do Supabase).
-- Termina SEMPRE com um erro de propósito para reverter tudo; a mensagem é o relatório.
-- Todas as linhas devem começar por "OK". "FALHOU" significa um problema a corrigir.
-- ===========================================================================
do $$
declare
  a uuid := gen_random_uuid();
  b uuid := gen_random_uuid();
  c uuid := gen_random_uuid();
  d uuid := gen_random_uuid();
  inst uuid := '00000000-0000-0000-0000-000000000000';
  r text := '';
  n integer;
  t text;
  j jsonb;
  codigo_a text;
  codigo_b text;
  fid uuid;
  fid2 uuid;
  did uuid;
  hoje date := (now() at time zone 'Europe/Lisbon')::date;
begin
  update public.app_config set signups_open = true;
  insert into auth.users (id, instance_id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values (a, inst, 'authenticated', 'authenticated', 'a@teste.local', '{"display_name":"Ana"}'::jsonb, now(), now()),
         (b, inst, 'authenticated', 'authenticated', 'b@teste.local', '{"display_name":"Bruno"}'::jsonb, now(), now()),
         (c, inst, 'authenticated', 'authenticated', 'c@teste.local', '{"display_name":"Carla"}'::jsonb, now(), now()),
         (d, inst, 'authenticated', 'authenticated', 'd@teste.local', '{"display_name":"Diogo"}'::jsonb, now(), now());
  update public.app_config set signups_open = false;

  -- Treinos: A treinou hoje e há 40 dias; B treinou hoje; um segredo do corpo e da comida da A.
  insert into public.workouts (user_id, workout_date) values (a, hoje), (a, hoje - 40), (b, hoje);
  insert into public.body_logs (user_id, log_date, weight_kg) values (a, hoje, 77.7);
  update public.plans set is_active = false where user_id in (a, b);
  insert into public.plans (user_id, days_per_week) values (a, 3);

  -- ===== sem consentimento =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.my_social();
  r := r || case when (j ->> 'consent') = 'false' then 'OK     sem consentimento nao ha codigo nem amigos' else 'FALHOU consent ' || j::text end || E'\n';
  begin perform public.request_friend('AAAAAAAA');
    r := r || E'FALHOU pediu amizade sem consentimento\n';
  exception when insufficient_privilege then r := r || E'OK     sem consentimento nao pede amizade\n'; end;
  begin perform public.create_challenge('x', hoje, hoje + 5, '{}');
    r := r || E'FALHOU criou desafio sem consentimento\n';
  exception when insufficient_privilege then r := r || E'OK     sem consentimento nao cria desafio\n'; end;

  -- ===== consentimento e códigos =====
  perform public.give_social_consent();
  perform public.give_social_consent();
  j := public.my_social();
  codigo_a := j ->> 'code';
  r := r || case when codigo_a ~ '^[A-HJ-NP-Z2-9]{8}$' then 'OK     A tem codigo de 8 letras (repetir o consentimento nao muda nada)' else 'FALHOU codigo ' || coalesce(codigo_a, 'null') end || E'\n';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.give_social_consent();
  codigo_b := public.my_social() ->> 'code';
  r := r || case when codigo_b <> codigo_a then 'OK     cada pessoa tem o seu codigo' else 'FALHOU codigos iguais' end || E'\n';

  -- B não encontra ninguém por nome; código errado e o próprio código dão "nao-encontrado".
  r := r || case when public.request_friend('ZZZZZZZZ') = 'nao-encontrado' then 'OK     codigo errado: nao encontrado' else 'FALHOU codigo errado' end || E'\n';
  r := r || case when public.request_friend(codigo_b) = 'nao-encontrado' then 'OK     o proprio codigo nao serve' else 'FALHOU proprio codigo' end || E'\n';
  r := r || case when public.request_friend('  ' || lower(codigo_a) || ' ') = 'enviado' then 'OK     B pede amizade a A (minusculas e espacos aceites)' else 'FALHOU pedir amizade' end || E'\n';
  r := r || case when public.request_friend(codigo_a) = 'ja-enviado' then 'OK     repetir o pedido nao duplica' else 'FALHOU repetir pedido' end || E'\n';
  j := public.my_social();
  r := r || case when jsonb_array_length(j -> 'sent') = 1 and jsonb_array_length(j -> 'friends') = 0 then 'OK     B ve o pedido enviado, ainda sem amigos' else 'FALHOU sent ' || j::text end || E'\n';
  reset role;

  -- Pendente: A ainda não aceitou, B não vê contagens de A.
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.my_social();
  fid := ((j -> 'received' -> 0) ->> 'id')::uuid;
  r := r || case when jsonb_array_length(j -> 'received') = 1 and (j -> 'received' -> 0 ->> 'name') = 'Bruno' then 'OK     A ve o pedido recebido de Bruno' else 'FALHOU received ' || j::text end || E'\n';
  -- Um estranho (D, sem pedido) nunca aceita o pedido de outros.
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.give_social_consent();
  r := r || case when public.respond_friend_request(fid, true) = false then 'OK     um estranho nao aceita pedidos dos outros' else 'FALHOU estranho aceitou' end || E'\n';
  r := r || case when public.remove_friend(fid) = false then 'OK     um estranho nao apaga amizades dos outros' else 'FALHOU estranho apagou' end || E'\n';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := r || case when public.respond_friend_request(fid, true) then 'OK     A aceita o pedido' else 'FALHOU aceitar' end || E'\n';
  j := public.my_social();
  r := r || case when jsonb_array_length(j -> 'friends') = 1
                   and (j -> 'friends' -> 0 ->> 'name') = 'Bruno'
                   and (j -> 'friends' -> 0 ->> 'week_days')::int = 1
                   and (j -> 'friends' -> 0 ->> 'month_days')::int = 1
                 then 'OK     A ve o Bruno com 1 dia esta semana e este mes' else 'FALHOU amigo ' || j::text end || E'\n';
  -- O que um amigo recebe são só estes campos.
  r := r || case when (select array_agg(k order by k) from jsonb_object_keys(j -> 'friends' -> 0) k) = array['id', 'month_days', 'name', 'week_days', 'week_goal']
                 then 'OK     o amigo so expoe id, nome, dias da semana, dias do mes e meta' else 'FALHOU campos do amigo' end || E'\n';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.my_social();
  r := r || case when (j -> 'friends' -> 0 ->> 'name') = 'Ana' and (j -> 'friends' -> 0 ->> 'week_goal')::int = 3 and (j -> 'friends' -> 0 ->> 'month_days')::int = 1
                 then 'OK     B ve a Ana com meta 3 e so os dias deste mes (o treino de ha 40 dias nao conta)' else 'FALHOU Ana ' || j::text end || E'\n';
  -- Nenhum dado do corpo/comida é legível diretamente por B.
  select count(*) into n from public.body_logs;
  r := r || case when n = 0 then 'OK     B nao le o peso da Ana' else 'FALHOU B leu ' || n || ' linha(s) de peso' end || E'\n';
  select count(*) into n from public.workouts where user_id = a;
  r := r || case when n = 0 then 'OK     B nao le os treinos da Ana diretamente' else 'FALHOU B leu treinos' end || E'\n';
  select count(*) into n from public.friend_codes where user_id = a;
  r := r || case when n = 0 then 'OK     B nao le o codigo da Ana na tabela' else 'FALHOU B leu codigo' end || E'\n';
  -- Escrita direta nas tabelas sociais é recusada.
  begin insert into public.friendships (requester_id, addressee_id) values (b, d);
    r := r || E'FALHOU inseriu amizade diretamente\n';
  exception when insufficient_privilege then r := r || E'OK     nao se escreve nas tabelas sociais diretamente\n'; end;
  begin update public.friend_codes set code = 'AAAAAAAA' where user_id = b;
    r := r || E'FALHOU alterou codigo diretamente\n';
  exception when insufficient_privilege then r := r || E'OK     nao se altera o codigo diretamente\n'; end;
  -- Só o amigo aceite: C (consentiu, sem ligação) não vê nada da Ana.
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.my_social();
  r := r || case when jsonb_array_length(j -> 'friends') = 0 and jsonb_array_length(j -> 'received') = 0 then 'OK     C nao ve ninguem' else 'FALHOU C ve ' || j::text end || E'\n';
  reset role;

  -- Visitantes sem sessão.
  perform set_config('request.jwt.claims', '', true);
  set local role anon;
  begin perform public.my_social();
    r := r || E'FALHOU anon leu\n';
  exception when insufficient_privilege then r := r || E'OK     sem sessao nao se le nada\n'; end;
  reset role;

  -- ===== anti-adivinhação =====
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  for n in 1..9 loop
    perform public.request_friend('ZZZZZZZZ');
  end loop;
  r := r || case when public.request_friend('ZZZZZZZZ') = 'nao-encontrado' and public.request_friend('ZZZZZZZZ') = 'muitas-tentativas'
                 then 'OK     depois de 10 codigos errados numa hora, bloqueia' else 'FALHOU limite de tentativas' end || E'\n';
  reset role;

  -- ===== regenerar o código =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  t := public.regenerate_friend_code();
  r := r || case when t <> codigo_a and public.my_social() ->> 'code' = t then 'OK     A muda o codigo; amigos aceites ficam' else 'FALHOU regenerar' end || E'\n';
  r := r || case when jsonb_array_length(public.my_social() -> 'friends') = 1 then 'OK     o Bruno continua amigo' else 'FALHOU perdeu amigo' end || E'\n';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', d, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.give_social_consent();
  r := r || case when public.request_friend(codigo_a) = 'nao-encontrado' then 'OK     o codigo antigo deixa de funcionar' else 'FALHOU codigo antigo' end || E'\n';
  reset role;

  -- ===== desafios =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  fid2 := ((public.my_social() -> 'friends' -> 0) ->> 'id')::uuid;
  begin perform public.create_challenge('', hoje, hoje + 5, '{}');
    r := r || E'FALHOU nome vazio\n';
  exception when check_violation then r := r || E'OK     desafio sem nome e recusado\n'; end;
  begin perform public.create_challenge('x', hoje - 1, hoje + 5, '{}');
    r := r || E'FALHOU comecou no passado\n';
  exception when check_violation then r := r || E'OK     desafio no passado e recusado\n'; end;
  begin perform public.create_challenge('x', hoje, hoje + 90, '{}');
    r := r || E'FALHOU mais de 62 dias\n';
  exception when check_violation then r := r || E'OK     desafio com mais de 62 dias e recusado\n'; end;
  -- Convida B (amigo) e D (que não é amigo: tem de ser ignorado).
  did := public.create_challenge('Dezembro', hoje, hoje + 20, array[fid2, gen_random_uuid()]);
  reset role;
  select count(*) into n from public.challenge_members where challenge_id = did; -- como dono da base (a RLS so mostraria a linha da A)
  set local role authenticated;
  r := r || case when n = 2 then 'OK     o desafio convida so amigos aceites (A + B)' else 'FALHOU membros ' || n end || E'\n';
  j := public.my_challenges();
  r := r || case when jsonb_array_length(j) = 1 and (j -> 0 ->> 'mine')::boolean and jsonb_array_length(j -> 0 -> 'members') = 1
                 then 'OK     A ve o desafio; o convidado ainda nao conta' else 'FALHOU desafio A ' || j::text end || E'\n';
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.my_challenges();
  r := r || case when (j -> 0 ->> 'status') = 'invited' and jsonb_array_length(j -> 0 -> 'members') = 0 and (j -> 0 ->> 'owner_name') = 'Ana'
                 then 'OK     B convidado ve o nome e as datas mas nao o ranking' else 'FALHOU convite ' || j::text end || E'\n';
  r := r || case when public.respond_challenge(did, true) then 'OK     B entra no desafio' else 'FALHOU entrar' end || E'\n';
  j := public.my_challenges();
  r := r || case when jsonb_array_length(j -> 0 -> 'members') = 2
                  and (j -> 0 -> 'members' -> 0 ->> 'days')::int = 1 and (j -> 0 -> 'members' -> 1 ->> 'days')::int = 1
                 then 'OK     o ranking mostra so contagens (1 e 1)' else 'FALHOU ranking ' || j::text end || E'\n';
  r := r || case when (select array_agg(k order by k) from jsonb_object_keys(j -> 0 -> 'members' -> 0) k) = array['days', 'me', 'name']
                 then 'OK     cada linha do ranking so tem nome, contagem e se es tu' else 'FALHOU campos do ranking' end || E'\n';
  reset role;

  -- C, estranho, não vê o desafio nem pode entrar nele.
  perform set_config('request.jwt.claims', json_build_object('sub', c, 'role', 'authenticated')::text, true);
  set local role authenticated;
  r := r || case when jsonb_array_length(public.my_challenges()) = 0 then 'OK     C nao ve o desafio' else 'FALHOU C ve desafio' end || E'\n';
  r := r || case when public.respond_challenge(did, true) = false then 'OK     C nao pode entrar sem convite' else 'FALHOU C entrou' end || E'\n';
  r := r || case when public.leave_challenge(did) = false then 'OK     C nao apaga desafios dos outros' else 'FALHOU C apagou' end || E'\n';
  reset role;

  -- B sai; A (dona) apaga.
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  t := public.leave_challenge(did)::text;
  r := r || case when t = 'true' and jsonb_array_length(public.my_challenges()) = 0 then 'OK     B sai do desafio' else 'FALHOU sair' end || E'\n';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  t := public.leave_challenge(did)::text;
  r := r || case when t = 'true' and jsonb_array_length(public.my_challenges()) = 0 then 'OK     a dona apaga o desafio' else 'FALHOU apagar' end || E'\n';

  -- ===== limite de desafios ativos =====
  for n in 1..10 loop
    perform public.create_challenge('Desafio ' || n, hoje, hoje + 5, '{}');
  end loop;
  begin perform public.create_challenge('Onze', hoje, hoje + 5, '{}');
    r := r || E'FALHOU passou de 10 desafios ativos\n';
  exception when check_violation then r := r || E'OK     maximo de 10 desafios ativos\n'; end;
  reset role;

  -- ===== exportar e retirar =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  j := public.export_my_data();
  r := r || case when (j ->> 'codigo_de_amigo') is not null and jsonb_array_length(j -> 'amizades') = 1 and jsonb_array_length(j -> 'desafios_que_criei') = 10
                 then 'OK     exportar inclui codigo, amizades e desafios' else 'FALHOU exportar ' || left(j::text, 200) end || E'\n';
  r := r || case when not (j::text ilike '%b@teste.local%') then 'OK     a exportacao nao traz emails de outros' else 'FALHOU email na exportacao' end || E'\n';
  perform public.withdraw_social();
  r := r || case when (public.my_social() ->> 'consent') = 'false' then 'OK     retirar o consentimento apaga tudo' else 'FALHOU retirar' end || E'\n';
  reset role;
  select count(*) into n from public.challenges where owner_id = a;
  r := r || case when n = 0 then 'OK     os desafios da A foram apagados' else 'FALHOU desafios ficaram' end || E'\n';
  select count(*) into n from public.friendships where a in (requester_id, addressee_id);
  r := r || case when n = 0 then 'OK     as amizades da A foram apagadas' else 'FALHOU amizades ficaram' end || E'\n';
  select count(*) into n from public.friend_codes where user_id = a;
  r := r || case when n = 0 then 'OK     o codigo da A foi apagado' else 'FALHOU codigo ficou' end || E'\n';
  -- Os treinos continuam (só o social foi apagado).
  select count(*) into n from public.workouts where user_id = a;
  r := r || case when n = 2 then 'OK     os treinos da A continuam' else 'FALHOU treinos ' || n end || E'\n';

  -- ===== apagar a conta apaga o resto (cascata) =====
  delete from auth.users where id = b;
  select count(*) into n from public.friend_codes where user_id = b;
  r := r || case when n = 0 then 'OK     apagar a conta do B apaga o codigo dele' else 'FALHOU cascata' end || E'\n';

  raise exception E'RELATORIO\n%', r;
end $$;
