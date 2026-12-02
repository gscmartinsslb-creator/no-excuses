-- ===========================================================================
-- Bot do Telegram a ler o plano e os treinos do Supabase
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- O bot (Python, GitHub Actions) chama bot_resumo(segredo) com a chave pública do site. Só devolve dados
-- se o segredo estiver certo, e só da pessoa ligada em bot_config.
-- A linha de bot_config (quem é a pessoa) NÃO está neste ficheiro de propósito: o repositório é público.
-- Foi criada à parte com: insert into public.bot_config (user_id) select id from auth.users where email = '<email da pessoa>';
-- O segredo gera-se sozinho e lê-se no painel do Supabase (Table Editor, bot_config): vai para o GitHub (BOT_SEGREDO), nunca para o chat.
-- ===========================================================================

create table public.bot_config (
  id smallint primary key default 1 check (id = 1),
  user_id uuid not null references auth.users (id) on delete cascade,
  secret text not null default encode(extensions.gen_random_bytes(24), 'hex')
);
alter table public.bot_config enable row level security;
revoke all on public.bot_config from anon, authenticated;

create function public.bot_resumo(p_segredo text)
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

  return jsonb_build_object(
    'hoje', v_hoje,
    'meta', v_plano.days_per_week,
    'treinos', v_treinos,
    'dia', case when v_dia.id is null then null
                else jsonb_build_object('nome', v_dia.name, 'foco', v_dia.focus, 'exercicios', v_exercicios) end
  );
end $$;

revoke execute on function public.bot_resumo(text) from public;
grant execute on function public.bot_resumo(text) to anon, authenticated;
