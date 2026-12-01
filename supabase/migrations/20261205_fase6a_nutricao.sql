-- ===========================================================================
-- Fase 6A: metas diárias e registo de comida (calorias e proteína, por refeição)
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
-- ===========================================================================

create table public.nutrition_goals (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  calories integer not null check (calories between 1000 and 6000),
  protein_g integer not null check (protein_g between 20 and 400),
  updated_at timestamptz not null default now()
);
alter table public.nutrition_goals enable row level security;
revoke all on public.nutrition_goals from anon, authenticated;
grant select, insert, update on public.nutrition_goals to authenticated;
create policy "nutrition_goals: ler as próprias" on public.nutrition_goals
  for select to authenticated using (user_id = (select auth.uid()));
create policy "nutrition_goals: criar as próprias" on public.nutrition_goals
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "nutrition_goals: alterar as próprias" on public.nutrition_goals
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

create table public.food_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  log_date date not null,
  meal text not null check (meal in ('pequeno-almoco', 'almoco', 'lanche', 'jantar', 'outros')),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  grams numeric(7, 1) check (grams is null or (grams > 0 and grams <= 5000)),
  calories integer not null check (calories between 0 and 5000),
  protein_g numeric(5, 1) not null check (protein_g between 0 and 500),
  created_at timestamptz not null default now()
);
create index food_logs_user_date_idx on public.food_logs (user_id, log_date);
alter table public.food_logs enable row level security;
revoke all on public.food_logs from anon, authenticated;
grant select, insert, delete on public.food_logs to authenticated;
create policy "food_logs: ler os próprios" on public.food_logs
  for select to authenticated using (user_id = (select auth.uid()));
create policy "food_logs: criar os próprios" on public.food_logs
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "food_logs: apagar os próprios" on public.food_logs
  for delete to authenticated using (user_id = (select auth.uid()));

-- Define (ou altera) as metas diárias.
create function public.save_nutrition_goals(p_calories integer, p_protein integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  insert into public.nutrition_goals (calories, protein_g)
  values (p_calories, p_protein)
  on conflict (user_id) do update
    set calories = excluded.calories, protein_g = excluded.protein_g, updated_at = now();
end $$;

-- Regista um alimento numa refeição (máximo 60 por dia; só dos últimos 7 dias até amanhã).
create function public.add_food_log(
  p_date date,
  p_meal text,
  p_name text,
  p_grams numeric,
  p_calories integer,
  p_protein numeric
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_date is null or p_date < current_date - 7 or p_date > current_date + 1 then
    raise exception 'Data inválida' using errcode = '22023';
  end if;
  if (select count(*) from public.food_logs
       where user_id = (select auth.uid()) and log_date = p_date) >= 60 then
    raise exception 'Atingiste o limite de 60 alimentos por dia' using errcode = '54000';
  end if;

  insert into public.food_logs (log_date, meal, name, grams, calories, protein_g)
  values (p_date, p_meal, btrim(p_name), p_grams, p_calories, p_protein)
  returning id into v_id;
  return v_id;
end $$;

-- Apaga um alimento registado. Devolve se algo foi apagado.
create function public.delete_food_log(p_id uuid)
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
  delete from public.food_logs where id = p_id and user_id = (select auth.uid());
  get diagnostics v_apagados = row_count;
  return v_apagados > 0;
end $$;

revoke execute on function public.save_nutrition_goals(integer, integer) from public, anon;
revoke execute on function public.add_food_log(date, text, text, numeric, integer, numeric) from public, anon;
revoke execute on function public.delete_food_log(uuid) from public, anon;
grant execute on function public.save_nutrition_goals(integer, integer) to authenticated;
grant execute on function public.add_food_log(date, text, text, numeric, integer, numeric) to authenticated;
grant execute on function public.delete_food_log(uuid) to authenticated;
