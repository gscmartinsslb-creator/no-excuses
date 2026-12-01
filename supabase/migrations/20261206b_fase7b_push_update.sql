-- Fase 7B (correção apanhada pelo teste SQL): guardar o mesmo telemóvel outra vez faz "upsert",
-- que precisa de permissão (e política) de alteração nas próprias linhas.
-- Já aplicada ao projeto Supabase "no-excuses". Fica aqui como registo.
grant update on public.push_subscriptions to authenticated;
create policy "push_subscriptions: alterar as próprias" on public.push_subscriptions
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
