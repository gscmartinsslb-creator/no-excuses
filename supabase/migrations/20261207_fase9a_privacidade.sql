-- Fase 9A: direitos RGPD (exportar os meus dados, apagar os dados do corpo, apagar a conta).

-- Exportar: devolve tudo o que a pessoa tem (security invoker: a RLS e o filtro por utilizador garantem que só vê o que é dela).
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
    'telemoveis_com_lembretes', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id') from public.push_subscriptions x where x.user_id = uid), '[]'),
    'definicoes_dos_lembretes', (select to_jsonb(x) - 'user_id' from public.reminder_settings x where x.user_id = uid)
  );
end $$;

-- Apagar os dados do corpo (idade, altura, peso, sexo e o consentimento): o resto da conta fica.
-- security definer porque o utilizador não tem UPDATE direto em profiles (só por funções); só mexe no PRÓPRIO perfil.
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
end $$;

-- Apagar a conta: remove o utilizador; tudo o que é dele cai em cascata (todas as tabelas apontam para auth.users com ON DELETE CASCADE).
-- security definer porque o utilizador normal não pode mexer em auth.users; só apaga a PRÓPRIA conta.
create or replace function public.delete_my_account()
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
  delete from auth.users where id = uid;
end $$;

revoke all on function public.export_my_data() from public, anon;
revoke all on function public.delete_body_data() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.export_my_data() to authenticated;
grant execute on function public.delete_body_data() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
