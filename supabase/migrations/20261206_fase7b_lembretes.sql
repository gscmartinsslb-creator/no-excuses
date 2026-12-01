-- ===========================================================================
-- Fase 7B: lembretes por notificação (push), por utilizador
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- Como funciona: de 15 em 15 minutos o agendador (pg_cron) chama a função de servidor "lembretes",
-- que pergunta à base de dados quem deve receber um lembrete agora (due_reminders) e envia as notificações.
-- ===========================================================================

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- Os telemóveis (browsers) que aceitaram receber notificações.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique check (endpoint ~ '^https://' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) between 20 and 200),
  auth text not null check (char_length(auth) between 8 and 100),
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;
revoke all on public.push_subscriptions from anon, authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;
create policy "push_subscriptions: ler as próprias" on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy "push_subscriptions: criar as próprias" on public.push_subscriptions
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "push_subscriptions: apagar as próprias" on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));

-- No máximo 5 telemóveis por pessoa (vale também para escritas diretas na tabela).
create function public.push_subscriptions_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.push_subscriptions where user_id = new.user_id) >= 5 then
    raise exception 'Atingiste o limite de 5 telemóveis com lembretes' using errcode = '54000';
  end if;
  return new;
end $$;
create trigger push_subscriptions_limit
  before insert on public.push_subscriptions
  for each row execute function public.push_subscriptions_limit();

-- Que lembretes a pessoa quer e a que horas (múltiplos de 15 minutos, hora de Lisboa).
create table public.reminder_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  training boolean not null default true,
  at_risk boolean not null default true,
  minute_of_day smallint not null default 1050 check (minute_of_day between 0 and 1439 and minute_of_day % 15 = 0),
  updated_at timestamptz not null default now()
);
alter table public.reminder_settings enable row level security;
revoke all on public.reminder_settings from anon, authenticated;
grant select, insert, update on public.reminder_settings to authenticated;
create policy "reminder_settings: ler as próprias" on public.reminder_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "reminder_settings: criar as próprias" on public.reminder_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "reminder_settings: alterar as próprias" on public.reminder_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Um lembrete por pessoa e por dia (evita repetidos). Só o servidor escreve aqui.
create table public.reminder_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  kind text not null check (kind in ('treino', 'em-risco')),
  sent_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.reminder_log enable row level security;
revoke all on public.reminder_log from anon, authenticated;

-- Chaves do servidor de notificações (uma linha só). Só o servidor (service_role) lê.
create table public.push_config (
  id smallint primary key default 1 check (id = 1),
  public_key text,
  private_key text,
  cron_secret text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
alter table public.push_config enable row level security;
revoke all on public.push_config from anon, authenticated;
insert into public.push_config (id) values (1);

-- Guardar as definições dos lembretes.
create function public.save_reminder_settings(p_training boolean, p_at_risk boolean, p_minute integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.reminder_settings (training, at_risk, minute_of_day)
  values (p_training, p_at_risk, p_minute)
  on conflict (user_id) do update
    set training = excluded.training, at_risk = excluded.at_risk,
        minute_of_day = excluded.minute_of_day, updated_at = now();
end $$;

-- Guardar o telemóvel que aceitou notificações (repetir o mesmo não duplica).
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.push_subscriptions (endpoint, p256dh, auth)
  values (p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- Tirar um telemóvel (ao desligar os lembretes ou ao terminar a sessão).
create function public.remove_push_subscription(p_endpoint text)
returns boolean
language plpgsql
set search_path = ''
as $$
declare
  v_apagados integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = (select auth.uid());
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

-- Quem deve receber um lembrete AGORA (só o servidor chama isto). Regista que foi enviado: no máximo um por dia.
--  - "em-risco": a meta da semana só se cumpre treinando em todos os dias que restam (incluindo hoje);
--  - "treino": hoje é um dia de treino do plano e ainda não há treino registado.
create function public.due_reminders(p_now timestamptz default now())
returns table (user_id uuid, kind text, title text, body text, endpoint text, p256dh text, auth text)
language plpgsql
security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_local timestamp := p_now at time zone 'Europe/Lisbon';
  v_dia date := (p_now at time zone 'Europe/Lisbon')::date;
  v_min integer := (extract(hour from v_local) * 60 + extract(minute from v_local))::integer;
  v_iso integer := extract(isodow from v_local)::integer;
  v_segunda date := (p_now at time zone 'Europe/Lisbon')::date - (extract(isodow from v_local)::integer - 1);
begin
  return query
  with base as (
    select s.user_id as uid, s.training, s.at_risk, p.days_per_week,
           (select pd.name from public.plan_days pd where pd.plan_id = p.id and pd.weekday = v_iso limit 1) as nome_hoje,
           (select count(*) from public.workouts w
             where w.user_id = s.user_id and w.workout_date between v_segunda and v_dia)::integer as feitos,
           exists (select 1 from public.workouts w
                    where w.user_id = s.user_id and w.workout_date = v_dia) as treinou_hoje
      from public.reminder_settings s
      join public.plans p on p.user_id = s.user_id and p.is_active
     where (s.training or s.at_risk)
       and s.minute_of_day <= v_min and s.minute_of_day > v_min - 15
       and exists (select 1 from public.push_subscriptions x where x.user_id = s.user_id)
  ), contas as (
    select b.*, greatest(b.days_per_week - b.feitos, 0) as faltam,
           (8 - v_iso) as dias_com_hoje
      from base b
     where not b.treinou_hoje
  ), decididos as (
    select c.uid,
           case
             when c.at_risk and c.faltam > 0 and c.faltam = c.dias_com_hoje then 'em-risco'
             when c.training and c.nome_hoje is not null then 'treino'
           end as tipo,
           c.nome_hoje, c.faltam, c.dias_com_hoje
      from contas c
  ), novos as (
    insert into public.reminder_log (user_id, day, kind)
    select d.uid, v_dia, d.tipo from decididos d where d.tipo is not null
    on conflict (user_id, day) do nothing
    returning reminder_log.user_id as uid, reminder_log.kind as tipo
  )
  select n.uid, n.tipo,
         case n.tipo when 'em-risco' then 'A tua meta da semana está em risco'
                     else 'Hoje é dia de treino' end,
         case n.tipo
           when 'em-risco' then format('Faltam %s %s e só restam %s %s. Treina hoje.',
                  d.faltam, case when d.faltam = 1 then 'treino' else 'treinos' end,
                  d.dias_com_hoje, case when d.dias_com_hoje = 1 then 'dia' else 'dias' end)
           else format('Ainda não registaste o treino de %s. Sem desculpas.', d.nome_hoje)
         end,
         x.endpoint, x.p256dh, x.auth
    from novos n
    join decididos d on d.uid = n.uid
    join public.push_subscriptions x on x.user_id = n.uid;
end $$;

-- Guardar as chaves geradas pelo servidor (só a primeira vez). Devolve se guardou.
create function public.init_push_config(p_public text, p_private text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_linhas integer;
begin
  update public.push_config set public_key = p_public, private_key = p_private
   where id = 1 and public_key is null;
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end $$;

create function public.get_push_config()
returns table (public_key text, private_key text, cron_secret text)
language sql
security definer
set search_path = ''
as $$ select c.public_key, c.private_key, c.cron_secret from public.push_config c where c.id = 1 $$;

-- Quem pode chamar o quê.
revoke execute on function public.push_subscriptions_limit() from public, anon, authenticated;
revoke execute on function public.save_reminder_settings(boolean, boolean, integer) from public, anon;
revoke execute on function public.save_push_subscription(text, text, text) from public, anon;
revoke execute on function public.remove_push_subscription(text) from public, anon;
grant execute on function public.save_reminder_settings(boolean, boolean, integer) to authenticated;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;
grant execute on function public.remove_push_subscription(text) to authenticated;

revoke execute on function public.due_reminders(timestamptz) from public, anon, authenticated;
revoke execute on function public.init_push_config(text, text) from public, anon, authenticated;
revoke execute on function public.get_push_config() from public, anon, authenticated;
grant execute on function public.due_reminders(timestamptz) to service_role;
grant execute on function public.init_push_config(text, text) to service_role;
grant execute on function public.get_push_config() to service_role;
grant select, delete on public.push_subscriptions to service_role;

-- De 15 em 15 minutos chama a função "lembretes" (só ela envia; a chave secreta vem da tabela push_config).
select cron.schedule(
  'enviar-lembretes',
  '*/15 * * * *',
  $cron$
  select net.http_post(
    url := 'https://vlepdmkmwaejmnpfhvnh.supabase.co/functions/v1/lembretes',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select cron_secret from public.push_config where id = 1)
    ),
    body := jsonb_build_object('acao', 'enviar')
  );
  $cron$
);
