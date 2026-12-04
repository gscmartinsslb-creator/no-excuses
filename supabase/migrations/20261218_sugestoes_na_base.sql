-- ===========================================================================
-- Sugestões guardadas na base de dados (2026-12-04).
-- Antes: a função de servidor «sugestoes» enviava-as por email (Gmail). A conta Gmail da app
-- ficou bloqueada pela Google («Não foi possível validar a sua identidade»), por isso agora
-- a sugestão fica numa tabela e o dono da app lê-a no painel do Supabase.
-- Sem email, sem palavras-passe, 0 €. A função de servidor fica publicada mas sem uso.
-- ===========================================================================

create table public.feedback_messages (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  kind text not null check (kind in ('sugestao', 'problema')),
  body text not null check (char_length(body) between 10 and 2000),
  app_version text check (char_length(app_version) <= 40),
  screen_width integer check (screen_width between 0 and 10000),
  user_agent text check (char_length(user_agent) <= 300)
);
create index feedback_messages_user_created_idx on public.feedback_messages (user_id, created_at);
create index feedback_messages_created_idx on public.feedback_messages (created_at desc);
alter table public.feedback_messages enable row level security;
revoke all on public.feedback_messages from anon, authenticated;
-- A pessoa lê as suas (para «descarregar os meus dados»). Escrever só pela função abaixo.
grant select on public.feedback_messages to authenticated;
create policy "feedback_messages: ler as próprias" on public.feedback_messages
  for select to authenticated using (user_id = (select auth.uid()));

-- Guardar uma sugestão: valida, aplica o limite de 5 em 24 horas e insere.
-- O bloqueio por pessoa faz com que pedidos em simultâneo esperem uns pelos outros
-- (sem ele, 10 toques ao mesmo tempo viam todos "menos de 5" e entravam 10).
-- security definer porque quem usa o site não pode escrever diretamente na tabela.
create or replace function public.send_feedback(p_kind text, p_body text, p_context jsonb default '{}'::jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_body text := btrim(coalesce(p_body, ''));
  v_ctx jsonb := case when jsonb_typeof(p_context) = 'object' then p_context else '{}'::jsonb end;
  v_largura integer;
  v_total integer;
begin
  if uid is null then
    raise exception 'Sessão necessária' using errcode = '28000';
  end if;
  if p_kind is null or p_kind not in ('sugestao', 'problema') then
    raise exception 'Escolhe se é uma sugestão ou um problema.' using errcode = '22023';
  end if;
  if char_length(v_body) < 10 or char_length(v_body) > 2000 then
    raise exception 'A mensagem tem de ter entre 10 e 2000 caracteres.' using errcode = '22023';
  end if;
  -- A largura do ecrã só se aceita se for um número inteiro razoável; senão fica vazia.
  if jsonb_typeof(v_ctx -> 'largura') = 'number' and (v_ctx ->> 'largura') ~ '^[0-9]{1,5}$' then
    v_largura := least((v_ctx ->> 'largura')::integer, 10000);
  end if;

  perform pg_advisory_xact_lock(hashtext('feedback:' || uid::text));
  select count(*) into v_total from public.feedback_messages
   where user_id = uid and created_at > now() - interval '24 hours';
  if v_total >= 5 then
    raise exception 'Já enviaste 5 mensagens nas últimas 24 horas. Tenta mais tarde.' using errcode = '54000';
  end if;

  insert into public.feedback_messages (user_id, kind, body, app_version, screen_width, user_agent)
  values (
    uid,
    p_kind,
    v_body,
    left(regexp_replace(coalesce(v_ctx ->> 'versao', ''), '[\r\n]+', ' ', 'g'), 40),
    v_largura,
    left(regexp_replace(coalesce(v_ctx ->> 'userAgent', ''), '[\r\n]+', ' ', 'g'), 300)
  );
end $$;

revoke execute on function public.send_feedback(text, text, jsonb) from public, anon;
grant execute on function public.send_feedback(text, text, jsonb) to authenticated;

-- Exportar os dados passa a incluir as sugestões (com o texto).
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
    'sugestoes', coalesce((select jsonb_agg(to_jsonb(x) - 'user_id' - 'id' order by x.created_at) from public.feedback_messages x where x.user_id = uid), '[]'),
    'amizades', coalesce((select jsonb_agg(jsonb_build_object('estado', x.status, 'pedido_por_mim', x.requester_id = uid, 'desde', x.created_at))
                           from public.friendships x where uid in (x.requester_id, x.addressee_id)), '[]')
  );
end $$;
