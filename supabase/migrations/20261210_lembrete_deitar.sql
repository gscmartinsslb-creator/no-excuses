-- ===========================================================================
-- Lembrete de ir dormir (notificação à hora de deitar que a pessoa escolhe)
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- Funciona com o mesmo agendador de 15 em 15 minutos e a mesma função de servidor "lembretes":
-- due_reminders passa a devolver também linhas do tipo 'deitar'. Um por pessoa e por dia.
-- ===========================================================================

alter table public.reminder_settings
  add column bedtime boolean not null default false,
  add column bedtime_minute smallint not null default 1380
    check (bedtime_minute between 0 and 1439 and bedtime_minute % 15 = 0);

-- Um lembrete de deitar por pessoa e por dia (só o servidor escreve aqui).
create table public.bedtime_log (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.bedtime_log enable row level security;
revoke all on public.bedtime_log from anon, authenticated;

-- Guardar o lembrete de deitar. Se a pessoa ainda não tinha definições, cria-as com os valores por omissão dos outros lembretes.
create function public.save_bedtime_reminder(p_enabled boolean, p_minute integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.reminder_settings (bedtime, bedtime_minute)
  values (p_enabled, p_minute)
  on conflict (user_id) do update
    set bedtime = excluded.bedtime, bedtime_minute = excluded.bedtime_minute, updated_at = now();
end $$;

revoke execute on function public.save_bedtime_reminder(boolean, integer) from public, anon;
grant execute on function public.save_bedtime_reminder(boolean, integer) to authenticated;

-- due_reminders: o que já fazia (treino / em risco) mais o lembrete de deitar.
create or replace function public.due_reminders(p_now timestamptz default now())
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

  -- Hora de ir dormir: à hora escolhida (janela de 15 minutos), com um telemóvel registado, uma vez por dia.
  return query
  with candidatos as (
    select s.user_id as uid
      from public.reminder_settings s
     where s.bedtime
       and s.bedtime_minute <= v_min and s.bedtime_minute > v_min - 15
       and exists (select 1 from public.push_subscriptions x where x.user_id = s.user_id)
  ), novos as (
    insert into public.bedtime_log (user_id, day)
    select c.uid, v_dia from candidatos c
    on conflict (user_id, day) do nothing
    returning bedtime_log.user_id as uid
  )
  select n.uid, 'deitar'::text, 'Hora de ir dormir'::text,
         'O sono também faz parte do treino. Larga o telemóvel e descansa.'::text,
         x.endpoint, x.p256dh, x.auth
    from novos n
    join public.push_subscriptions x on x.user_id = n.uid;
end $$;

revoke execute on function public.due_reminders(timestamptz) from public, anon, authenticated;
grant execute on function public.due_reminders(timestamptz) to service_role;
