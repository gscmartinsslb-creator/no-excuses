-- ===========================================================================
-- Meta de cada semana (2026-12-04): quem muda de plano não perde o passado.
-- Cada semana pede os dias do plano que estava ativo na SEGUNDA-FEIRA dessa semana
-- (o plano mais recente criado até essa segunda, em Lisboa; antes do primeiro plano, o primeiro).
-- A mesma regra existe no site (src/progresso/streak.ts) e no bot (resumo_supabase.py): mudar os 3 juntos.
-- ===========================================================================

create or replace function public.meta_da_semana(p_user uuid, p_segunda date)
returns integer
language sql
stable
set search_path = ''
as $$
  select coalesce(
    (select p.days_per_week from public.plans p
      where p.user_id = p_user and (p.created_at at time zone 'Europe/Lisbon')::date <= p_segunda
      order by p.created_at desc limit 1),
    (select p.days_per_week from public.plans p
      where p.user_id = p_user
      order by p.created_at asc limit 1)
  )::integer
$$;
-- Só para uso interno das funções do servidor (due_reminders, bot_resumo).
revoke execute on function public.meta_da_semana(uuid, date) from public, anon, authenticated;

-- O bot passa a receber também o histórico de planos (para a meta de cada semana).
create or replace function public.bot_resumo(p_segredo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_cfg public.bot_config;
  v_hoje date := (now() at time zone 'Europe/Lisbon')::date;
  v_iso integer := extract(isodow from (now() at time zone 'Europe/Lisbon'))::integer;
  v_plano public.plans;
  v_dia public.plan_days;
  v_exercicios jsonb := '[]'::jsonb;
  v_treinos jsonb;
  v_pausas jsonb;
  v_metas jsonb;
begin
  select * into v_cfg from public.bot_config where id = 1;
  if v_cfg.id is null or p_segredo is null or p_segredo <> v_cfg.secret then
    raise exception 'Não autorizado' using errcode = '28000';
  end if;

  select * into v_plano from public.plans where user_id = v_cfg.user_id and is_active;
  if v_plano.id is not null then
    select * into v_dia from public.plan_days where plan_id = v_plano.id and weekday = v_iso;
    if v_dia.id is not null then
      select coalesce(jsonb_agg(jsonb_build_object(
               'nome', coalesce(l.name_pt, ue.name),
               'series', pe.sets, 'reps_min', pe.reps_min, 'reps_max', pe.reps_max) order by pe.position), '[]'::jsonb)
        into v_exercicios
        from public.plan_exercises pe
        left join public.exercise_library l on l.key = pe.exercise_key
        left join public.user_exercises ue on ue.id = pe.user_exercise_id
       where pe.plan_day_id = v_dia.id;
    end if;
  end if;

  select coalesce(jsonb_agg(w.workout_date order by w.workout_date), '[]'::jsonb) into v_treinos
    from public.workouts w where w.user_id = v_cfg.user_id and w.workout_date <= v_hoje;

  select coalesce(jsonb_agg(p.week_start order by p.week_start), '[]'::jsonb) into v_pausas
    from public.streak_pauses p where p.user_id = v_cfg.user_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'desde', (p.created_at at time zone 'Europe/Lisbon')::date,
           'dias', p.days_per_week) order by p.created_at), '[]'::jsonb)
    into v_metas
    from public.plans p where p.user_id = v_cfg.user_id;

  return jsonb_build_object(
    'hoje', v_hoje,
    'meta', v_plano.days_per_week,
    'metas', v_metas,
    'treinos', v_treinos,
    'pausas', v_pausas,
    'dia', case when v_dia.id is null then null
                else jsonb_build_object('nome', v_dia.name, 'foco', v_dia.focus, 'exercicios', v_exercicios) end
  );
end $$;

-- Os lembretes de treino e de meta em risco não avisam numa semana de pausa,
-- e a meta em risco usa a meta desta semana (a do plano ativo na segunda-feira).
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
    select s.user_id as uid, s.training, s.at_risk, public.meta_da_semana(s.user_id, v_segunda) as days_per_week,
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
       and not exists (select 1 from public.streak_pauses sp where sp.user_id = s.user_id and sp.week_start = v_segunda)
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
