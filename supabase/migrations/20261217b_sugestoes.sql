-- ===========================================================================
-- Sugestões (2026-12-04): a pessoa escreve na app e a função de servidor «sugestoes»
-- envia-a por email para o Gmail da app. Aqui só fica a HORA de cada envio
-- (para o limite de 5 por dia); o texto nunca é guardado na base de dados.
-- ===========================================================================

create table public.feedback_log (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index feedback_log_user_created_idx on public.feedback_log (user_id, created_at);
alter table public.feedback_log enable row level security;
revoke all on public.feedback_log from anon, authenticated;
-- A pessoa pode ler as suas (só horas; para «descarregar os meus dados»). Só o servidor escreve.
grant select on public.feedback_log to authenticated;
create policy "feedback_log: ler os próprios" on public.feedback_log
  for select to authenticated using (user_id = (select auth.uid()));

-- Reservar um lugar ANTES de enviar o email: insere a linha e conta as últimas 24 h já com ela.
-- O bloqueio por pessoa faz com que pedidos em simultâneo esperem uns pelos outros
-- (sem ele, 10 pedidos ao mesmo tempo viam todos "menos de 5" e saíam 10 emails).
-- Devolve o id do lugar, ou null se já havia 5 (nesse caso não fica nada na tabela).
create or replace function public.reserve_feedback_slot(p_user uuid)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_total integer;
begin
  perform pg_advisory_xact_lock(hashtext('feedback:' || p_user::text));
  insert into public.feedback_log (user_id) values (p_user) returning id into v_id;
  select count(*) into v_total from public.feedback_log
   where user_id = p_user and created_at > now() - interval '24 hours';
  if v_total > 5 then
    delete from public.feedback_log where id = v_id;
    return null;
  end if;
  return v_id;
end $$;

-- Se o email não sair, o lugar volta a ficar livre (só o da própria pessoa).
create or replace function public.release_feedback_slot(p_id bigint, p_user uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.feedback_log where id = p_id and user_id = p_user;
$$;

-- Só o servidor (a função «sugestoes», com a chave de serviço) as usa.
revoke execute on function public.reserve_feedback_slot(uuid) from public, anon, authenticated;
revoke execute on function public.release_feedback_slot(bigint, uuid) from public, anon, authenticated;
grant execute on function public.reserve_feedback_slot(uuid) to service_role;
grant execute on function public.release_feedback_slot(bigint, uuid) to service_role;

-- Exportar os dados passa a incluir as horas das sugestões enviadas.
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
    'sugestoes_enviadas', coalesce((select jsonb_agg(x.created_at order by x.created_at) from public.feedback_log x where x.user_id = uid), '[]'),
    'amizades', coalesce((select jsonb_agg(jsonb_build_object('estado', x.status, 'pedido_por_mim', x.requester_id = uid, 'desde', x.created_at))
                           from public.friendships x where uid in (x.requester_id, x.addressee_id)), '[]')
  );
end $$;
