-- ===========================================================================
-- Bem-estar (abas Sono, Corpo e Diário) + teste grátis de 7 dias
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
--  - Teste grátis: 7 dias a contar de profiles.created_at. Enquanto app_config.paywall_active for falso (o estado de hoje),
--    ninguém é bloqueado; ligar o interruptor passa a bloquear ESCRITAS nas abas novas a quem não está no teste (ler continua a funcionar).
--    Quando houver pagamento, é aqui (my_access / wellbeing_gate) que se acrescenta "subscrição ativa".
--  - Dados de sono, peso e humor são dados de saúde: só se guardam depois de um consentimento explícito (wellbeing_consent),
--    que se pode retirar a qualquer momento (withdraw_wellbeing), apagando tudo.
-- ===========================================================================

alter table public.app_config add column paywall_active boolean not null default false;

create table public.wellbeing_consent (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  given_at timestamptz not null default now()
);
alter table public.wellbeing_consent enable row level security;
revoke all on public.wellbeing_consent from anon, authenticated;
grant select, insert, delete on public.wellbeing_consent to authenticated;
create policy "wellbeing_consent: ler o próprio" on public.wellbeing_consent
  for select to authenticated using (user_id = (select auth.uid()));
create policy "wellbeing_consent: dar o próprio" on public.wellbeing_consent
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "wellbeing_consent: retirar o próprio" on public.wellbeing_consent
  for delete to authenticated using (user_id = (select auth.uid()));

-- Sono: uma linha por manhã (sleep_date = o dia em que acordaste).
create table public.sleep_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  sleep_date date not null,
  bedtime time not null,
  wake_time time not null,
  minutes smallint not null check (minutes between 30 and 1080),
  quality smallint not null check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  unique (user_id, sleep_date)
);

-- Corpo: peso e (opcional) cintura.
create table public.body_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  weight_kg numeric(4, 1) not null check (weight_kg between 25 and 400),
  waist_cm numeric(4, 1) check (waist_cm is null or waist_cm between 30 and 250),
  created_at timestamptz not null default now(),
  unique (user_id, log_date)
);

-- Diário: energia e humor de 1 a 5 e uma nota curta.
create table public.journal_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  energy smallint not null check (energy between 1 and 5),
  mood smallint not null check (mood between 1 and 5),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  unique (user_id, log_date)
);

do $$
declare
  t text;
begin
  foreach t in array array['sleep_logs', 'body_logs', 'journal_logs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))', t || ': ler os próprios', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))', t || ': criar os próprios', t);
    execute format('create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t || ': alterar os próprios', t);
    execute format('create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))', t || ': apagar os próprios', t);
  end loop;
end $$;

-- O que a pessoa pode usar: o teste grátis, o interruptor e o consentimento. (Lê app_config, que o site não lê diretamente.)
create function public.my_access()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_criada timestamptz;
  v_pago boolean;
  v_ate timestamptz;
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  select created_at into v_criada from public.profiles where id = uid;
  select paywall_active into v_pago from public.app_config limit 1;
  v_pago := coalesce(v_pago, false);
  v_ate := coalesce(v_criada, now()) + interval '7 days';
  return jsonb_build_object(
    'trial_ends_at', v_ate,
    'paywall_active', v_pago,
    'has_access', (not v_pago) or now() < v_ate,
    'wellbeing_consent', exists (select 1 from public.wellbeing_consent where user_id = uid)
  );
end $$;

-- Porteiro das escritas nas abas novas: sessão, acesso (teste grátis) e consentimento.
create function public.wellbeing_gate()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  a jsonb;
begin
  a := public.my_access();
  if not (a ->> 'has_access')::boolean then
    raise exception 'O teste grátis terminou' using errcode = '42501';
  end if;
  if not (a ->> 'wellbeing_consent')::boolean then
    raise exception 'Falta o consentimento para guardar dados de bem-estar' using errcode = '42501';
  end if;
end $$;

create function public.give_wellbeing_consent()
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.wellbeing_consent default values on conflict (user_id) do nothing;
end $$;

-- Retirar o consentimento apaga tudo o que foi guardado nas abas de bem-estar.
create function public.withdraw_wellbeing()
returns void
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  delete from public.sleep_logs where user_id = uid;
  delete from public.body_logs where user_id = uid;
  delete from public.journal_logs where user_id = uid;
  delete from public.wellbeing_consent where user_id = uid;
end $$;

create function public.save_sleep(p_date date, p_bed time, p_wake time, p_quality integer)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_min integer;
begin
  perform public.wellbeing_gate();
  if p_date is null or p_date < current_date - 30 or p_date > current_date + 1 then
    raise exception 'Data inválida' using errcode = '22023';
  end if;
  v_min := ((extract(epoch from (p_wake - p_bed)) / 60)::integer + 1440) % 1440;
  if v_min < 30 or v_min > 1080 then
    raise exception 'Duração de sono inválida' using errcode = '22023';
  end if;
  insert into public.sleep_logs (sleep_date, bedtime, wake_time, minutes, quality)
  values (p_date, p_bed, p_wake, v_min, p_quality)
  on conflict (user_id, sleep_date) do update
    set bedtime = excluded.bedtime, wake_time = excluded.wake_time,
        minutes = excluded.minutes, quality = excluded.quality;
end $$;

create function public.save_body(p_date date, p_weight numeric, p_waist numeric)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.wellbeing_gate();
  if p_date is null or p_date < current_date - 30 or p_date > current_date + 1 then
    raise exception 'Data inválida' using errcode = '22023';
  end if;
  insert into public.body_logs (log_date, weight_kg, waist_cm)
  values (p_date, p_weight, p_waist)
  on conflict (user_id, log_date) do update
    set weight_kg = excluded.weight_kg, waist_cm = excluded.waist_cm;
end $$;

create function public.save_journal(p_date date, p_energy integer, p_mood integer, p_note text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.wellbeing_gate();
  if p_date is null or p_date < current_date - 30 or p_date > current_date + 1 then
    raise exception 'Data inválida' using errcode = '22023';
  end if;
  insert into public.journal_logs (log_date, energy, mood, note)
  values (p_date, p_energy, p_mood, nullif(btrim(p_note), ''))
  on conflict (user_id, log_date) do update
    set energy = excluded.energy, mood = excluded.mood, note = excluded.note;
end $$;

-- Apagar uma entrada (deixa sempre apagar, mesmo sem acesso: os dados são da pessoa).
create function public.delete_wellbeing_entry(p_kind text, p_date date)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_apagados integer;
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_kind = 'sono' then
    delete from public.sleep_logs where user_id = uid and sleep_date = p_date;
  elsif p_kind = 'corpo' then
    delete from public.body_logs where user_id = uid and log_date = p_date;
  elsif p_kind = 'diario' then
    delete from public.journal_logs where user_id = uid and log_date = p_date;
  else
    raise exception 'Tipo inválido' using errcode = '22023';
  end if;
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

-- Exportar passa a incluir as abas novas; apagar os dados do corpo apaga também o peso e a cintura.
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
    'frases_favoritas', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.favorite_quotes x where x.user_id = uid), '[]'),
    'metas_de_nutricao', (select to_jsonb(x) - 'user_id' from public.nutrition_goals x where x.user_id = uid),
    'comida', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.food_logs x where x.user_id = uid), '[]'),
    'sono', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.sleep_logs x where x.user_id = uid), '[]'),
    'peso_e_medidas', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.body_logs x where x.user_id = uid), '[]'),
    'diario', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.journal_logs x where x.user_id = uid), '[]'),
    'consentimento_bem_estar', (select to_jsonb(x) - 'user_id' from public.wellbeing_consent x where x.user_id = uid),
    'telemoveis_com_lembretes', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.push_subscriptions x where x.user_id = uid), '[]'),
    'definicoes_dos_lembretes', (select to_jsonb(x) - 'user_id' from public.reminder_settings x where x.user_id = uid)
  );
end $$;

create or replace function public.delete_body_data()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  update public.profiles
     set age = null, height_cm = null, weight_kg = null, sex = null, body_data_consent_at = null, updated_at = now()
   where id = (select auth.uid());
  delete from public.body_logs where user_id = (select auth.uid());
end $$;

-- Quem pode chamar o quê.
revoke execute on function public.my_access() from public, anon;
revoke execute on function public.wellbeing_gate() from public, anon;
revoke execute on function public.give_wellbeing_consent() from public, anon;
revoke execute on function public.withdraw_wellbeing() from public, anon;
revoke execute on function public.save_sleep(date, time, time, integer) from public, anon;
revoke execute on function public.save_body(date, numeric, numeric) from public, anon;
revoke execute on function public.save_journal(date, integer, integer, text) from public, anon;
revoke execute on function public.delete_wellbeing_entry(text, date) from public, anon;
grant execute on function public.my_access() to authenticated;
grant execute on function public.wellbeing_gate() to authenticated;
grant execute on function public.give_wellbeing_consent() to authenticated;
grant execute on function public.withdraw_wellbeing() to authenticated;
grant execute on function public.save_sleep(date, time, time, integer) to authenticated;
grant execute on function public.save_body(date, numeric, numeric) to authenticated;
grant execute on function public.save_journal(date, integer, integer, text) to authenticated;
grant execute on function public.delete_wellbeing_entry(text, date) to authenticated;
