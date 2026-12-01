# No Excuses

Site para registar treinos, manter o streak e não aceitar desculpas. Pensado para o telemóvel.

**Estado:** Fase 3 (questionário inicial, biblioteca de exercícios e plano por regras). O plano de treino já é o da pessoa; o registo de treinos, o streak e o XP ainda usam dados de demonstração (Fase 4).

## Plano de treino

- A biblioteca vive em `src/data/biblioteca.json`. Depois de a alterar, corre `npm run gerar:biblioteca` (atualiza `supabase/seed/biblioteca.sql`; um teste falha se esquecer).
- O gerador (`src/plano/gerador.ts`) é por regras, sem IA, e é testado com as 720 combinações possíveis do questionário.
- Testes SQL da base de dados: `supabase/tests/isolamento.sql` e `supabase/tests/plano.sql`.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o site para desenvolver (http://localhost:5173) |
| `npm test` | Testes unitários e dos ecrãs |
| `npm run test:e2e` | Testes de ponta a ponta num Android simulado |
| `npm run build` | Verifica os tipos e gera o site final |

## Segurança

- Só entra quem tiver um **código de convite** (tabela `invites`, sem acesso pela API).
- Cada pessoa só vê e altera os seus dados (RLS). O teste `supabase/tests/isolamento.sql` prova-o e deve correr sempre que o modelo de dados mudar.
- As chaves em `src/lib/supabase.ts` são **públicas por desenho**. Chaves secretas (service role, IA) nunca entram no site.

## Publicação

Cada alteração enviada para `main` corre os testes no GitHub. Só se todos passarem o site é publicado no GitHub Pages.
Um agendamento diário (`manter-ativo.yml`) mantém o Supabase grátis ativo.

## Configuração do Supabase (painel, uma vez)

Authentication → URL Configuration:
- **Site URL:** `https://gscmartinsslb-creator.github.io/no-excuses/`
- **Redirect URLs:** `https://gscmartinsslb-creator.github.io/no-excuses/**` e `http://localhost:5173/**`

Authentication → Sign In / Providers → Email: palavra-passe com **mínimo 8 caracteres** e confirmação de email ligada.
