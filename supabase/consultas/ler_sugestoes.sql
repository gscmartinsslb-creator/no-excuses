-- Ler as sugestões e erros enviados na app (mais recentes primeiro).
-- Como usar: painel do Supabase → SQL Editor → colar isto → Run. Só lê, não muda nada.
-- (Também se vê a tabela «feedback_messages» no Table Editor, mas aí só aparece o id da pessoa.)
select
  m.created_at at time zone 'Europe/Lisbon' as quando,
  case m.kind when 'problema' then 'Problema' else 'Sugestão' end as tipo,
  coalesce(p.display_name, '(sem nome)') as nome,
  u.email,
  m.body as mensagem,
  m.app_version as versao,
  m.screen_width as largura,
  m.user_agent as telemovel
from public.feedback_messages m
left join public.profiles p on p.id = m.user_id
left join auth.users u on u.id = m.user_id
order by m.created_at desc
limit 100;
