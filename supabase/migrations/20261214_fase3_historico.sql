-- ===========================================================================
-- Fase 3: histórico e calendário
--  - notas por exercício e dia (exercise_notes)
--  - séries por músculo por semana (weekly_muscle_sets)
--  - exportar os dados passa a incluir as notas
-- Todas as funções são security invoker: a RLS continua a valer.
-- ===========================================================================

create table public.exercise_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note_date date not null,
  exercise_key text not null check (char_length(exercise_key) between 1 and 80),
  note text not null check (char_length(btrim(note)) between 1 and 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, note_date, exercise_key)
);
alter table public.exercise_notes enable row level security;

revoke all on public.exercise_notes from anon, authenticated;
grant select, insert, delete on public.exercise_notes to authenticated;
grant update (note, updated_at) on public.exercise_notes to authenticated;

create policy "exercise_notes: ler as próprias" on public.exercise_notes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "exercise_notes: criar as próprias" on public.exercise_notes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "exercise_notes: atualizar as próprias" on public.exercise_notes
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "exercise_notes: apagar as próprias" on public.exercise_notes
  for delete to authenticated using (user_id = (select auth.uid()));

-- Guarda (ou atualiza) a nota de um exercício num dia. Texto vazio apaga a nota.
create function public.save_exercise_note(p_date date, p_exercise_key text, p_note text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_texto text := btrim(coalesce(p_note, ''));
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_date is null or p_date < current_date - 400 or p_date > current_date + 1 then
    raise exception 'Data inválida' using errcode = '22023';
  end if;
  if p_exercise_key is null or char_length(p_exercise_key) not between 1 and 80 then
    raise exception 'Exercício inválido' using errcode = '22023';
  end if;
  if char_length(v_texto) > 300 then
    raise exception 'A nota pode ter no máximo 300 caracteres' using errcode = '22023';
  end if;

  if v_texto = '' then
    delete from public.exercise_notes
     where user_id = (select auth.uid()) and note_date = p_date and exercise_key = p_exercise_key;
    return;
  end if;

  if (select count(*) from public.exercise_notes where user_id = (select auth.uid())) >= 2000
     and not exists (
       select 1 from public.exercise_notes
        where user_id = (select auth.uid()) and note_date = p_date and exercise_key = p_exercise_key
     ) then
    raise exception 'Chegaste ao limite de notas. Apaga algumas antigas.' using errcode = '23514';
  end if;

  insert into public.exercise_notes (note_date, exercise_key, note)
  values (p_date, p_exercise_key, v_texto)
  on conflict (user_id, note_date, exercise_key)
  do update set note = excluded.note, updated_at = now();
end $$;

-- As notas de um dia.
create function public.day_notes(p_date date)
returns table (exercise_key text, note text)
language sql
stable
set search_path = ''
as $$
  select n.exercise_key, n.note
    from public.exercise_notes n
   where n.user_id = (select auth.uid()) and n.note_date = p_date
   order by n.exercise_key
$$;

-- A nota mais recente de cada exercício, antes de uma data (para lembrar "a última vez").
create function public.last_notes(p_keys text[], p_before date)
returns table (exercise_key text, note_date date, note text)
language sql
stable
set search_path = ''
as $$
  select distinct on (n.exercise_key) n.exercise_key, n.note_date, n.note
    from public.exercise_notes n
   where n.user_id = (select auth.uid())
     and n.exercise_key = any (p_keys)
     and n.note_date < p_before
   order by n.exercise_key, n.note_date desc
$$;

-- Quantas séries a pessoa fez em cada grupo muscular em cada semana (segunda a domingo).
-- Junta a biblioteca e os exercícios próprios; exercícios que já não existem ficam de fora.
create function public.weekly_muscle_sets(p_weeks integer default 8)
returns table (week_start date, muscle_group text, sets integer)
language sql
stable
set search_path = ''
as $$
  with limites as (
    select (date_trunc('week', current_date::timestamp)::date
            - 7 * (greatest(1, least(coalesce(p_weeks, 8), 26)) - 1)) as inicio
  ), series as (
    select date_trunc('week', w.workout_date::timestamp)::date as semana,
           coalesce(
             lib.muscle_group,
             (select ue.muscle_group from public.user_exercises ue
               where l.exercise_key like 'u:%' and ue.user_id = (select auth.uid())
                 and 'u:' || ue.id::text = l.exercise_key)
           ) as grupo
      from public.exercise_logs l
      join public.workouts w on w.id = l.workout_id
      left join public.exercise_library lib on lib.key = l.exercise_key
     where l.user_id = (select auth.uid())
       and w.user_id = (select auth.uid())
       and w.workout_date >= (select inicio from limites)
  )
  select semana, grupo, count(*)::integer
    from series
   where grupo is not null
   group by semana, grupo
   order by semana, grupo
$$;

-- Exportar os dados passa a incluir as notas.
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

revoke execute on function public.save_exercise_note(date, text, text) from public, anon;
revoke execute on function public.day_notes(date) from public, anon;
revoke execute on function public.last_notes(text[], date) from public, anon;
revoke execute on function public.weekly_muscle_sets(integer) from public, anon;
grant execute on function public.save_exercise_note(date, text, text) to authenticated;
grant execute on function public.day_notes(date) to authenticated;
grant execute on function public.last_notes(text[], date) to authenticated;
grant execute on function public.weekly_muscle_sets(integer) to authenticated;
