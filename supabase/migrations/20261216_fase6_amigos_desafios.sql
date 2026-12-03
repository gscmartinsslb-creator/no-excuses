-- ===========================================================================
-- Fase 6: amigos por código e desafios de dias de treino.
--  - Consentimento próprio (social_consent). Sem consentimento não há código nem aparece a ninguém.
--  - Ninguém é encontrado por nome nem email: só quem tem o código de amigo pode pedir amizade.
--  - Os amigos veem SÓ: nome de exibição, dias treinados esta semana e este mês, e a meta semanal (dias do plano).
--    Nunca pesos, comida, sono, corpo nem notas. Leitura dos dados dos outros só por funções security definer.
--  - As tabelas só deixam cada pessoa LER as suas linhas; escrever é sempre por funções.
-- ===========================================================================

create table public.social_consent (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  given_at timestamptz not null default now()
);

create table public.friend_codes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{8}$')
);

create table public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users (id) on delete cascade,
  addressee_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  check (requester_id <> addressee_id)
);
-- Um só par de pessoas, qualquer que seja a ordem.
create unique index friendships_par_unico on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index friendships_addressee on public.friendships (addressee_id);
create index friendships_requester on public.friendships (requester_id);

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 40),
  start_date date not null,
  end_date date not null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date and end_date - start_date <= 61)
);
create index challenges_owner on public.challenges (owner_id);

create table public.challenge_members (
  challenge_id uuid not null references public.challenges (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'joined')),
  primary key (challenge_id, user_id)
);
create index challenge_members_user on public.challenge_members (user_id);

-- Tentativas falhadas de código (anti-adivinhação). Ninguém lê isto.
create table public.friend_code_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  at timestamptz not null default now()
);
create index friend_code_attempts_user on public.friend_code_attempts (user_id, at);

do $$
declare
  t text;
begin
  foreach t in array array['social_consent', 'friend_codes', 'friendships', 'challenges', 'challenge_members', 'friend_code_attempts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;
grant select on public.social_consent, public.friend_codes, public.friendships, public.challenges, public.challenge_members to authenticated;

create policy "social_consent: ler o próprio" on public.social_consent
  for select to authenticated using (user_id = (select auth.uid()));
create policy "friend_codes: ler o próprio" on public.friend_codes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "friendships: ler as próprias" on public.friendships
  for select to authenticated using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));
create policy "challenges: ler os próprios" on public.challenges
  for select to authenticated using (owner_id = (select auth.uid()));
create policy "challenge_members: ler os próprios" on public.challenge_members
  for select to authenticated using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Auxiliares (não executáveis a partir do site)
-- ---------------------------------------------------------------------------
create function public.social_gate()
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if not exists (select 1 from public.social_consent where user_id = uid) then
    raise exception 'Falta o consentimento para partilhar com amigos' using errcode = '42501';
  end if;
  return uid;
end $$;
revoke all on function public.social_gate() from public, anon, authenticated;

create function public.novo_codigo_de_amigo()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alfabeto constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  c text;
  i integer;
begin
  loop
    bytes := extensions.gen_random_bytes(8);
    c := '';
    for i in 0..7 loop
      c := c || substr(alfabeto, (get_byte(bytes, i) % 32) + 1, 1);
    end loop;
    exit when not exists (select 1 from public.friend_codes where code = c);
  end loop;
  return c;
end $$;
revoke all on function public.novo_codigo_de_amigo() from public, anon, authenticated;

-- Dias treinados (treinos registados) de uma pessoa num intervalo.
create function public.dias_treinados(p_user uuid, p_de date, p_ate date)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.workouts where user_id = p_user and workout_date between p_de and p_ate
$$;
revoke all on function public.dias_treinados(uuid, date, date) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Consentimento e código
-- ---------------------------------------------------------------------------
create function public.give_social_consent()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.social_consent (user_id) values (uid) on conflict (user_id) do nothing;
  insert into public.friend_codes (user_id, code) values (uid, public.novo_codigo_de_amigo()) on conflict (user_id) do nothing;
end $$;

-- Retirar apaga tudo o que é social: código, amizades, desafios que criaste e a tua presença nos outros.
create function public.withdraw_social()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  delete from public.challenges where owner_id = uid;
  delete from public.challenge_members where user_id = uid;
  delete from public.friendships where requester_id = uid or addressee_id = uid;
  delete from public.friend_code_attempts where user_id = uid;
  delete from public.friend_codes where user_id = uid;
  delete from public.social_consent where user_id = uid;
end $$;

-- Muda o código (o antigo deixa de funcionar; os amigos já aceites ficam).
create function public.regenerate_friend_code()
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  c text := public.novo_codigo_de_amigo();
begin
  update public.friend_codes set code = c where user_id = uid;
  return c;
end $$;

-- ---------------------------------------------------------------------------
-- Amigos
-- ---------------------------------------------------------------------------
-- Devolve: 'enviado' | 'amigos' | 'ja-enviado' | 'nao-encontrado' | 'limite-de-pedidos' | 'limite-de-amigos' | 'muitas-tentativas'
create function public.request_friend(p_code text)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  v_code text := upper(btrim(coalesce(p_code, '')));
  v_alvo uuid;
  f public.friendships;
begin
  if (select count(*) from public.friend_code_attempts where user_id = uid and at > now() - interval '1 hour') >= 10 then
    return 'muitas-tentativas';
  end if;
  select user_id into v_alvo from public.friend_codes where code = v_code;
  if v_alvo is null or v_alvo = uid then
    insert into public.friend_code_attempts (user_id) values (uid);
    return 'nao-encontrado';
  end if;
  select * into f from public.friendships
   where least(requester_id, addressee_id) = least(uid, v_alvo) and greatest(requester_id, addressee_id) = greatest(uid, v_alvo);
  if found then
    if f.status = 'accepted' then return 'amigos'; end if;
    if f.requester_id = uid then return 'ja-enviado'; end if;
    -- Já tinha um pedido dele para ti: aceitar.
    update public.friendships set status = 'accepted' where id = f.id;
    return 'amigos';
  end if;
  if (select count(*) from public.friendships where requester_id = uid and status = 'pending') >= 10 then
    return 'limite-de-pedidos';
  end if;
  if (select count(*) from public.friendships where status = 'accepted' and uid in (requester_id, addressee_id)) >= 30 then
    return 'limite-de-amigos';
  end if;
  insert into public.friendships (requester_id, addressee_id) values (uid, v_alvo);
  return 'enviado';
end $$;

-- Aceitar ou recusar um pedido recebido.
create function public.respond_friend_request(p_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  n integer;
begin
  if p_accept then
    if (select count(*) from public.friendships where status = 'accepted' and uid in (requester_id, addressee_id)) >= 30 then
      raise exception 'Já tens 30 amigos' using errcode = '23514';
    end if;
    update public.friendships set status = 'accepted' where id = p_id and addressee_id = uid and status = 'pending';
  else
    delete from public.friendships where id = p_id and addressee_id = uid and status = 'pending';
  end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Deixar de ser amigo, ou cancelar um pedido que enviaste. Tira também os dois dos desafios um do outro? Não: cada um sai dos seus.
create function public.remove_friend(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  n integer;
begin
  delete from public.friendships where id = p_id and uid in (requester_id, addressee_id);
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- O estado social: consentimento, código, amigos (com contagens) e pedidos.
create function public.my_social()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_seg date := date_trunc('week', v_hoje)::date;
  v_mes date := date_trunc('month', v_hoje)::date;
  v_consent boolean;
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  v_consent := exists (select 1 from public.social_consent where user_id = uid);
  if not v_consent then
    return jsonb_build_object('consent', false);
  end if;
  return jsonb_build_object(
    'consent', true,
    'code', (select code from public.friend_codes where user_id = uid),
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'name', coalesce(p.display_name, 'Amigo'),
        'week_days', public.dias_treinados(o.id, v_seg, v_hoje),
        'month_days', public.dias_treinados(o.id, v_mes, v_hoje),
        'week_goal', (select pl.days_per_week from public.plans pl where pl.user_id = o.id and pl.is_active)
      ) order by p.display_name)
      from public.friendships f
      join auth.users o on o.id = case when f.requester_id = uid then f.addressee_id else f.requester_id end
      left join public.profiles p on p.id = o.id
      where f.status = 'accepted' and uid in (f.requester_id, f.addressee_id)
    ), '[]'),
    'received', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', coalesce(p.display_name, 'Alguém')) order by f.created_at)
      from public.friendships f
      left join public.profiles p on p.id = f.requester_id
      where f.status = 'pending' and f.addressee_id = uid
    ), '[]'),
    'sent', coalesce((
      select jsonb_agg(jsonb_build_object('id', f.id, 'name', coalesce(p.display_name, 'Alguém')) order by f.created_at)
      from public.friendships f
      left join public.profiles p on p.id = f.addressee_id
      where f.status = 'pending' and f.requester_id = uid
    ), '[]')
  );
end $$;

-- ---------------------------------------------------------------------------
-- Desafios (dias de treino num intervalo de datas)
-- ---------------------------------------------------------------------------
create function public.create_challenge(p_name text, p_start date, p_end date, p_friend_ids uuid[])
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_id uuid;
  v_amigo uuid;
  fid uuid;
begin
  if btrim(coalesce(p_name, '')) = '' or char_length(btrim(p_name)) > 40 then
    raise exception 'O nome do desafio tem de ter entre 1 e 40 letras' using errcode = '23514';
  end if;
  if p_start is null or p_end is null or p_start < v_hoje or p_start > v_hoje + 31 or p_end < p_start or p_end - p_start > 61 then
    raise exception 'Datas do desafio inválidas' using errcode = '23514';
  end if;
  if (select count(*) from public.challenge_members m join public.challenges c on c.id = m.challenge_id
       where m.user_id = uid and m.status = 'joined' and c.end_date >= v_hoje) >= 10 then
    raise exception 'Já tens 10 desafios ativos' using errcode = '23514';
  end if;
  insert into public.challenges (owner_id, name, start_date, end_date) values (uid, btrim(p_name), p_start, p_end) returning id into v_id;
  insert into public.challenge_members (challenge_id, user_id, status) values (v_id, uid, 'joined');
  foreach fid in array coalesce(p_friend_ids, '{}') loop
    select case when requester_id = uid then addressee_id else requester_id end into v_amigo
      from public.friendships where id = fid and status = 'accepted' and uid in (requester_id, addressee_id);
    if v_amigo is not null then
      insert into public.challenge_members (challenge_id, user_id) values (v_id, v_amigo) on conflict do nothing;
    end if;
    v_amigo := null;
  end loop;
  return v_id;
end $$;

create function public.respond_challenge(p_id uuid, p_accept boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  n integer;
begin
  if p_accept then
    if (select count(*) from public.challenge_members m join public.challenges c on c.id = m.challenge_id
         where m.user_id = uid and m.status = 'joined' and c.end_date >= v_hoje) >= 10 then
      raise exception 'Já tens 10 desafios ativos' using errcode = '23514';
    end if;
    update public.challenge_members m set status = 'joined'
      from public.challenges c
     where m.challenge_id = p_id and m.user_id = uid and m.status = 'invited' and c.id = m.challenge_id and c.end_date >= v_hoje;
  else
    delete from public.challenge_members where challenge_id = p_id and user_id = uid and status = 'invited';
  end if;
  get diagnostics n = row_count;
  return n > 0;
end $$;

-- Quem criou apaga o desafio para todos; os outros só saem.
create function public.leave_challenge(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.social_gate();
  n integer;
begin
  delete from public.challenges where id = p_id and owner_id = uid;
  get diagnostics n = row_count;
  if n = 0 then
    delete from public.challenge_members where challenge_id = p_id and user_id = uid;
    get diagnostics n = row_count;
  end if;
  return n > 0;
end $$;

-- Os desafios em que estás (convidado ou dentro). Só quem entrou vê as contagens dos outros.
create function public.my_challenges()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if not exists (select 1 from public.social_consent where user_id = uid) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'start', c.start_date,
      'end', c.end_date,
      'mine', c.owner_id = uid,
      'status', me.status,
      'owner_name', coalesce(po.display_name, 'Alguém'),
      'members', case when me.status = 'joined' then coalesce((
          select jsonb_agg(jsonb_build_object(
            'name', coalesce(p.display_name, 'Amigo'),
            'me', m.user_id = uid,
            'days', public.dias_treinados(m.user_id, c.start_date, least(c.end_date, v_hoje))
          ) order by public.dias_treinados(m.user_id, c.start_date, least(c.end_date, v_hoje)) desc, p.display_name)
          from public.challenge_members m left join public.profiles p on p.id = m.user_id
          where m.challenge_id = c.id and m.status = 'joined'
        ), '[]') else '[]'::jsonb end
    ) order by c.end_date desc, c.created_at desc)
    from public.challenge_members me
    join public.challenges c on c.id = me.challenge_id
    left join public.profiles po on po.id = c.owner_id
    where me.user_id = uid
      and c.end_date >= v_hoje - 30
  ), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------------
-- Permissões: só pessoas com sessão (nunca visitantes) executam as funções públicas.
-- ---------------------------------------------------------------------------
do $$
declare
  f text;
begin
  foreach f in array array[
    'give_social_consent()', 'withdraw_social()', 'regenerate_friend_code()', 'request_friend(text)',
    'respond_friend_request(uuid, boolean)', 'remove_friend(uuid)', 'my_social()',
    'create_challenge(text, date, date, uuid[])', 'respond_challenge(uuid, boolean)', 'leave_challenge(uuid)', 'my_challenges()'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Exportar os dados inclui o que é social (só o que é teu).
-- ---------------------------------------------------------------------------
create or replace function public.export_my_data()
returns jsonb
language plpgsql
stable
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  return jsonb_build_object(
    'exportado_em', now(),
    'perfil', (select to_jsonb(p) - 'id' from public.profiles p where p.id = uid),
    'planos', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.plans x where x.user_id = uid), '[]'),
    'dias_do_plano', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.plan_days x where x.user_id = uid), '[]'),
    'exercicios_do_plano', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.plan_exercises x where x.user_id = uid), '[]'),
    'exercicios_proprios', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.user_exercises x where x.user_id = uid), '[]'),
    'treinos', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.workouts x where x.user_id = uid), '[]'),
    'series', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.exercise_logs x where x.user_id = uid), '[]'),
    'notas_dos_exercicios', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.exercise_notes x where x.user_id = uid), '[]'),
    'semanas_de_pausa', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.streak_pauses x where x.user_id = uid), '[]'),
    'frases_favoritas', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.favorite_quotes x where x.user_id = uid), '[]'),
    'metas_de_nutricao', (select to_jsonb(x) - 'user_id' from public.nutrition_goals x where x.user_id = uid),
    'comida', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.food_logs x where x.user_id = uid), '[]'),
    'sono', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.sleep_logs x where x.user_id = uid), '[]'),
    'peso_e_medidas', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.body_logs x where x.user_id = uid), '[]'),
    'diario', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.journal_logs x where x.user_id = uid), '[]'),
    'consentimento_bem_estar', (select to_jsonb(x) - 'user_id' from public.wellbeing_consent x where x.user_id = uid),
    'telemoveis_com_lembretes', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.push_subscriptions x where x.user_id = uid), '[]'),
    'definicoes_dos_lembretes', (select to_jsonb(x) - 'user_id' from public.reminder_settings x where x.user_id = uid),
    'consentimento_amigos', (select to_jsonb(x) - 'user_id' from public.social_consent x where x.user_id = uid),
    'codigo_de_amigo', (select x.code from public.friend_codes x where x.user_id = uid),
    'desafios_que_criei', coalesce((select jsonb_agg(to_jsonb(x) - 'owner_id' - 'id') from public.challenges x where x.owner_id = uid), '[]'),
    'amizades', coalesce((select jsonb_agg(jsonb_build_object('estado', x.status, 'pedido_por_mim', x.requester_id = uid, 'desde', x.created_at))
                           from public.friendships x where uid in (x.requester_id, x.addressee_id)), '[]')
  );
end $$;
