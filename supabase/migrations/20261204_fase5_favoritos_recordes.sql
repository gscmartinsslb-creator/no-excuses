-- ===========================================================================
-- Fase 5: frases favoritas na conta e histórico de cargas (para os recordes)
-- As frases vivem no site (src/data/frases.ts); a base só guarda o identificador das favoritas.
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

create table public.favorite_quotes (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- "q1", "q2"…: o formato é validado aqui; se a frase existe, valida o site.
  quote_id text not null check (quote_id ~ '^q[0-9]{1,4}$'),
  created_at timestamptz not null default now(),
  primary key (user_id, quote_id)
);
alter table public.favorite_quotes enable row level security;

revoke all on public.favorite_quotes from anon, authenticated;
grant select, insert, delete on public.favorite_quotes to authenticated;

create policy "favorite_quotes: ler as próprias" on public.favorite_quotes
  for select to authenticated using (user_id = (select auth.uid()));
create policy "favorite_quotes: criar as próprias" on public.favorite_quotes
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "favorite_quotes: apagar as próprias" on public.favorite_quotes
  for delete to authenticated using (user_id = (select auth.uid()));

-- Limite por pessoa (vale mesmo que alguém escreva na tabela sem passar pelas funções).
create function public.favorite_quotes_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select count(*) from public.favorite_quotes where user_id = new.user_id) >= 200 then
    raise exception 'Atingiste o limite de 200 frases favoritas' using errcode = '54000';
  end if;
  return new;
end $$;

create trigger favorite_quotes_limit
  before insert on public.favorite_quotes
  for each row execute function public.favorite_quotes_limit();

-- Guardar uma frase como favorita. Repetir não duplica.
create function public.add_favorite_quote(p_quote_id text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_quote_id is null or p_quote_id !~ '^q[0-9]{1,4}$' then
    raise exception 'Frase inválida' using errcode = '22023';
  end if;

  insert into public.favorite_quotes (quote_id)
  values (p_quote_id)
  on conflict (user_id, quote_id) do nothing;
end $$;

-- Tirar uma frase das favoritas. Devolve se algo foi removido.
create function public.remove_favorite_quote(p_quote_id text)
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

  delete from public.favorite_quotes
   where user_id = (select auth.uid()) and quote_id = p_quote_id;
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

-- A melhor carga de cada exercício em cada treino (só séries com carga). Serve para calcular os recordes.
create function public.weight_history()
returns table (exercise_key text, workout_date date, best_weight numeric, best_reps integer)
language sql
stable
set search_path = ''
as $$
  with melhores as (
    select l.exercise_key, w.workout_date, l.weight_kg, l.reps,
           row_number() over (
             partition by l.exercise_key, w.id
             order by l.weight_kg desc, l.reps desc
           ) as ordem
      from public.exercise_logs l
      join public.workouts w on w.id = l.workout_id
     where l.user_id = (select auth.uid())
       and w.user_id = (select auth.uid())
       and l.weight_kg > 0
  )
  select exercise_key, workout_date, weight_kg, reps
    from melhores
   where ordem = 1
   order by workout_date desc, exercise_key
   limit 5000
$$;

revoke execute on function public.favorite_quotes_limit() from public, anon, authenticated;
revoke execute on function public.add_favorite_quote(text) from public, anon;
revoke execute on function public.remove_favorite_quote(text) from public, anon;
revoke execute on function public.weight_history() from public, anon;

grant execute on function public.add_favorite_quote(text) to authenticated;
grant execute on function public.remove_favorite_quote(text) to authenticated;
grant execute on function public.weight_history() to authenticated;
