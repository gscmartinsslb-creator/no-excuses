# Melhorias para o uso real — Plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ecrã Definições, «Mudar o meu plano» com meta por semana, «Recentes» na comida e «Enviar sugestão» por email (servidor → Gmail da app).

**Architecture:** Site React (pasta `no-excuses`), base Supabase (migrações + testes SQL colados com `execute_sql`), uma Edge Function nova `sugestoes` (SMTP Gmail, porta 465), e o bot Python no repo pai (`../resumo_supabase.py`). A regra da meta por semana muda nos 3 sítios do streak ao mesmo tempo.

**Tech Stack:** Vite + React 19 + TS estrito, Vitest, Playwright (Edge local), Supabase (Postgres, Edge Functions Deno, `npm:nodemailer@6.9.16`), Python 3.12 unittest.

**Spec:** `docs/superpowers/specs/2026-12-04-melhorias-uso-real-design.md`

## Global Constraints
- Textos em PT-PT. Custo 0 €. Nenhum segredo no repo nem no chat: `GMAIL_USER` e `GMAIL_APP_PASSWORD` só nos Secrets das Edge Functions (passo manual do Guilherme).
- Sugestões: tipos `sugestao` | `problema`; texto 10 a 2000 caracteres (depois de `trim`); **5 por pessoa por 24 h**; `feedback_log` guarda só `user_id` e `created_at` (nunca o texto).
- Recentes: até **8**, últimos **30 dias**, distintos por `normalizar(nome)`, mais recente primeiro.
- Meta da semana = `days_per_week` do plano mais recente com data de criação (Lisboa) ≤ segunda-feira dessa semana; se nenhum, o primeiro plano; se não houver histórico, a meta atual.
- Cores novas nos dois temas. Botões que gravam com guarda `emCurso` (ref). Axe sem violações em claro e escuro.
- Commits: `git commit -m "..." -m "Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"`; nunca `2>$null` no git.
- Ao fim de cada tarefa: `npx tsc -p tsconfig.app.json --noEmit` e `npm test` verdes.

## Review Focus
1. Mudar de 2 para 3 dias a meio de uma semana: o streak e a meta desta semana não mudam; a próxima pede 3. (teste na Tarefa 2)
2. Conta criada a meio da semana com o 1.º plano criado depois da segunda: essa semana usa o 1.º plano, não rebenta. (Tarefa 2 e 3)
3. Sugestão que falha no servidor (sem segredos, Gmail recusa, 6.ª do dia): a mensagem de erro aparece e o texto continua na caixa. (Tarefa 6)
4. Recente com `gramas = null` ou `gramas = 0`-like: repete os valores totais, sem dividir por zero. (Tarefa 5)
5. «Cancelar» no questionário de mudar o plano: volta à app com o plano antigo, nada gravado. (Tarefa 4)

---

### Task 1: Ecrã Definições

**Files:**
- Create: `src/pages/Definicoes.tsx`, `src/pages/Definicoes.test.tsx`
- Modify: `src/App.tsx` (rota `/definicoes`), `src/components/Header.tsx` (botão ⚙), `src/pages/Conquistas.tsx` (tirar secções), `src/visita/passos.ts` (texto do passo de Conquistas), `src/index.css` (estilo do botão), testes que procuram as secções movidas (`src/pages/Conquistas.test.tsx`, e2e em `e2e/*.spec.ts`), `e2e/qualidade.spec.ts` (axe em `#/definicoes`, claro e escuro)

**Interfaces:**
- Produces: `Definicoes()` em `#/definicoes`; secções com `aria-labelledby` por esta ordem: «Enviar sugestão ou erro» (marcador para a Tarefa 6), «O teu plano» (marcador para a Tarefa 4), Aspeto, Preferências do treino, Lembretes, Semana de pausa, Instalar a app, Privacidade e dados, Conta. As Tarefas 4 e 6 substituem os marcadores pelos seus componentes.
- O `Header` ganha um `Link` para `/definicoes` com `aria-label="Definições"` e ícone `Settings` (lucide). `Definicoes` tem um link «Voltar» para `/conquistas`.

- [ ] **Step 1: Teste** `Definicoes.test.tsx`: `it('mostra as definições que saíram de Conquistas')` — renderiza com os providers dos testes de Conquistas e espera headings `Aspeto`, `Lembretes`, `Semana de pausa`, `Instalar a app`, `Privacidade e dados`, `Conta`. Em `Conquistas.test.tsx`: `it('Conquistas já não mostra as definições')` — `queryByRole('heading', {name: 'Aspeto'})` é `null`; nível e medalhas continuam.
- [ ] **Step 2:** `npm test -- Definicoes Conquistas` → FALHA.
- [ ] **Step 3:** Implementar. A função `terminarSessao` muda-se com a secção Conta. Teste do header: `getByRole('link', {name: 'Definições'})` leva a `#/definicoes`.
- [ ] **Step 4:** `npm test` e `npm run test:e2e` → verdes (atualizar os e2e que abriam Conquistas para chegar a Lembretes/Aspeto/Privacidade/Pausa/Instalar: passam a tocar em «Definições»).
- [ ] **Step 5:** Commit `Definicoes: ecra proprio para a configuracao (sai de Conquistas)`.

### Task 2: Meta por semana no site

**Files:**
- Modify: `src/progresso/streak.ts`, `src/progresso/streak.test.ts`, `src/progresso/resumo.ts` e `src/progresso/semanas.ts` (se usarem a meta por semana), `src/progresso/ProgressoProvider.tsx`, `src/dados/contexto.ts`, `src/dados/dadosSupabase.ts`, `src/dados/comCache.ts`, `src/test/dadosFalsos.ts`, `e2e/ajudas.ts` (simular a leitura de `plans`)

**Interfaces:**
- Produces (em `streak.ts`): `export type MetaDoPlano = { desde: string; dias: number }` (`desde` = AAAA-MM-DD Lisboa) e `export function metaDaSemana(segunda: string, metas: readonly MetaDoPlano[], metaAtual: number): number`.
- `calcularStreak(datas, meta, hoje, inicio, pausas = [], metas: readonly MetaDoPlano[] = [])`: cada semana (passadas e a atual) usa `metaDaSemana(segunda, metas, meta)`; `semanaAtual.meta` é essa. Sem `metas` o comportamento é o de hoje (a demo continua igual).
- `Dados.carregarMetasDoPlano: () => Promise<Resultado<MetaDoPlano[]>>` — `from('plans').select('days_per_week, created_at').order('created_at')`, `desde = dataIsoLisboa(new Date(created_at))`; em `comCache` com a chave `'metas'`.
- `ProgressoProvider` carrega as metas junto com as pausas; se falhar usa `[]`. Expõe-as em `calcularResumo` (parâmetro novo no fim).

- [ ] **Step 1: Testes** em `streak.test.ts`:
  - `metaDaSemana('2026-11-30', [{desde:'2026-11-01',dias:2},{desde:'2026-12-02',dias:3}], 3)` → `2`; para `'2026-12-07'` → `3`; plano criado na própria segunda (`desde:'2026-12-07'`) → conta nessa semana; sem planos antes → dias do primeiro; `[]` → `metaAtual`.
  - `it('mudar de 2 para 3 dias a meio da semana não muda esta semana')`: treinos 2 por semana durante 3 semanas, plano novo de 3 dias criado na quarta da semana atual com 2 treinos feitos; `semanaAtual.meta === 2`, `estado === 'cumprida'`, streak igual ao calculado com meta 2.
  - `it('as semanas antigas continuam cumpridas depois de subir a meta')`: mesmo histórico, hoje na semana seguinte; streak não volta a zero.
- [ ] **Step 2:** `npm test -- streak` → FALHA.
- [ ] **Step 3:** Implementar; ligar ao provider e aos dados; falsos com `metas` opcional em `dadosFalsos(..., { metas })`.
- [ ] **Step 4:** `npm test` verde; `npx tsc -p tsconfig.app.json --noEmit` limpo.
- [ ] **Step 5:** Commit `Streak: cada semana usa a meta do plano ativo na segunda-feira`.

### Task 3: Meta por semana na base de dados e no bot

**Files:**
- Create: `supabase/migrations/20261217_metas_por_semana.sql`, `supabase/tests/metas_por_semana.sql`
- Modify (repo do bot, pasta pai): `../resumo_supabase.py`, `../test_resumo_supabase.py`

**Interfaces:**
- SQL: `public.meta_da_semana(p_user uuid, p_segunda date) returns integer` (`language sql stable`, `search_path ''`, `revoke execute ... from public, anon, authenticated`). `due_reminders` = cópia da versão de `20261215_fase4_pausa_streak.sql` trocando `p.days_per_week` por `public.meta_da_semana(s.user_id, v_segunda)` (a parte do «deitar» copiada sem mudanças). `bot_resumo` = cópia da mesma migração com a chave nova `'metas'`: `jsonb_agg(jsonb_build_object('desde', (created_at at time zone 'Europe/Lisbon')::date, 'dias', days_per_week) order by created_at)`; `'meta'` mantém-se.
- Python: `calcular_streak(datas, meta, hoje, pausas=None, metas=None)` com `metas: list[tuple[date, int]] | None`; `meta_da_semana(segunda, metas, meta_atual) -> int` com a mesma regra; `interpretar` lê `resposta.get("metas", [])`.

- [ ] **Step 1: Testes** Python espelhando os dois casos da Tarefa 2 (`test_mudar_meta_a_meio_da_semana`, `test_semanas_antigas_continuam_cumpridas`) e `test_meta_da_semana_sem_plano_anterior`. Teste SQL (estilo dos outros: termina com erro de propósito, linhas `OK`/`FALHOU`): utilizador com plano de 2 dias criado há 3 semanas e plano de 3 dias criado na quarta desta semana → `meta_da_semana(u, segunda_atual) = 2`, `meta_da_semana(u, segunda_seguinte) = 3`; `bot_resumo` devolve `metas` com 2 elementos; `due_reminders` usa 2 nesta semana (com 1 treino feito e 1 dia restante → «em-risco» com «Falta 1 treino»).
- [ ] **Step 2:** `& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m unittest test_resumo_supabase` (na pasta pai) → FALHA.
- [ ] **Step 3:** Implementar Python e migração.
- [ ] **Step 4:** Python verde. A migração **não se aplica aqui** (Tarefa 7).
- [ ] **Step 5:** Commits separados: site (`supabase/`) e bot (`../`).

### Task 4: Mudar o meu plano

**Files:**
- Create: `src/plano/MudarPlano.tsx`, `src/plano/MudarPlano.test.tsx`, `src/onboarding/rascunhoAtual.ts`, `src/onboarding/rascunhoAtual.test.ts`
- Modify: `src/ComPerfil.tsx`, `src/onboarding/Onboarding.tsx`, `src/plano/contexto.ts`, `src/dados/contexto.ts`, `src/dados/dadosSupabase.ts`, `src/dados/mapeamento.ts`, `src/test/dadosFalsos.ts`, `src/pages/Definicoes.tsx`, `e2e/` (novo `mudar-plano.spec.ts`)

**Interfaces:**
- `Dados.carregarRespostas: () => Promise<Resultado<RespostasGuardadas | null>>` lendo de `profiles` `goal, level, days_per_week, equipment, session_minutes, age, height_cm, weight_kg, sex, body_data_consent_at` (null se o questionário nunca foi feito). Sem cache offline (é preciso internet para mudar o plano).
- `rascunhoDasRespostas(r: RespostasGuardadas, diasSemana: number[]): Rascunho` em `rascunhoAtual.ts` (`diasSemana` vem dos `weekday` dos dias do plano ativo; corpo: `saltar = true` se não há consentimento; números passam a texto).
- `Onboarding({ aoConcluir, inicial?: Rascunho, aoCancelar?: () => void })`: com `aoCancelar` mostra «Cancelar» em todos os passos.
- `ComPerfil`: novo estado `{ tipo: 'mudar-plano'; inicio; plano; inicial: Rascunho }` e `PlanoAcoes.mudarPlano(): Promise<Resultado<null>>` que carrega as respostas e entra nesse estado; cancelar volta a `'pronto'` com o mesmo plano; concluir faz `setTentativa`.
- `MudarPlano` (secção «O teu plano» em Definições): texto do plano atual (`N treinos por semana`), botão «Mudar o meu plano» → confirmação com o texto da spec («O plano novo substitui o atual. Os exercícios que criaste e as mudanças que fizeste ao plano ficam no plano antigo. Os treinos, séries, recordes, medalhas e XP ficam todos. A meta nova conta a partir da próxima segunda-feira.») → «Continuar» chama `mudarPlano`.

- [ ] **Step 1: Testes**: `rascunhoDasRespostas` (respostas completas → rascunho que passa a validação do passo de revisão; sem consentimento → `corpo.saltar === true`). `MudarPlano.test.tsx`: confirmação aparece; «Continuar» abre o questionário com «Força» já escolhido (via falsos); «Cancelar» volta ao Treino sem chamar `guardarOnboarding`; concluir chama `guardarOnboarding` 1 vez e o plano novo aparece.
- [ ] **Step 2:** `npm test -- MudarPlano rascunhoAtual` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` + e2e `mudar-plano.spec.ts` (simulação: `save_onboarding` aceita, `plans` devolve o novo) verdes.
- [ ] **Step 5:** Commit `Mudar o meu plano: voltar ao questionario ja preenchido, com cancelar`.

### Task 5: Recentes na comida

**Files:**
- Create: `src/nutricao/recentes.ts`, `src/nutricao/recentes.test.ts`
- Modify: `src/dados/contexto.ts`, `src/dados/dadosSupabase.ts` (+ `comCache.ts` com chave `'comida-recente'`), `src/test/dadosFalsos.ts`, `src/pages/Comida.tsx`, `src/pages/AdicionarAlimento.tsx`, `src/pages/AdicionarAlimento.test.tsx`, `e2e/ajudas.ts`

**Interfaces:**
- `Dados.carregarComidaRecente: (desde: string) => Promise<Resultado<AlimentoRegistado[]>>` — `food_logs` com `log_date >= desde`, `order('created_at', {ascending: false})`, `limit(200)`.
- `export type AlimentoRecente = { nome: string; gramas: number | null; calorias: number; proteinaG: number }` e `alimentosRecentes(registos: readonly AlimentoRegistado[], max = 8): AlimentoRecente[]` (entrada já da mais recente para a mais antiga; distintos por `normalizar(nome)`).
- `AdicionarAlimento` recebe `recentes?: readonly AlimentoRecente[]`; secção «Recentes» (lista com nome acessível «Alimentos recentes») só quando há itens. Tocar: com `gramas > 0` escolhe um `Alimento` `{ id: 'recente:<nome>', nome, kcal: calorias/gramas*100, prot: proteinaG/gramas*100, porcao: gramas }` e preenche as gramas; sem gramas abre o formulário «à mão» com nome, calorias e proteína. A pessoa confirma com o botão de adicionar que já existe.
- `Comida` carrega os recentes uma vez (`desde = somarDias(hoje, -30)`); se falhar, passa `[]`.

- [ ] **Step 1: Testes** `recentes.test.ts`: dedupe «Arroz» e «arroz » fica o mais recente; máximo 8; entrada vazia → `[]`. `AdicionarAlimento.test.tsx`: `it('repete um recente com gramas')` (Frango 150 g, 248 kcal → campo gramas = 150 e total igual); `it('repete um recente sem gramas')` (campos à mão com 300 kcal / 20 g); sem recentes não há a lista.
- [ ] **Step 2:** `npm test -- recentes AdicionarAlimento` → FALHA.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` + `npm run test:e2e` verdes.
- [ ] **Step 5:** Commit `Comida: recentes (ultimos 30 dias) para repetir com um toque`.

### Task 6: Enviar sugestão ou erro

**Files:**
- Create: `supabase/migrations/20261217b_sugestoes.sql`, `supabase/tests/sugestoes.sql`, `supabase/functions/sugestoes/index.ts`, `src/sugestoes/validar.ts`, `src/sugestoes/validar.test.ts`, `src/pages/EnviarSugestao.tsx`, `src/pages/EnviarSugestao.test.tsx`
- Modify: `src/dados/contexto.ts`, `src/dados/dadosSupabase.ts`, `src/test/dadosFalsos.ts`, `src/pages/Definicoes.tsx`, `src/privacidade/PoliticaDePrivacidade.tsx`, `vite.config.ts` + `src/vite-env.d.ts` (`define: { __DATA_DA_VERSAO__: JSON.stringify(new Date().toISOString().slice(0, 16)) }`), `e2e/ajudas.ts`

**Interfaces:**
- SQL: `feedback_log (id bigint identity pk, user_id uuid not null references auth.users on delete cascade, created_at timestamptz not null default now())`, índice `(user_id, created_at)`, RLS ligada **sem políticas**, `revoke all from anon, authenticated`. `export_my_data` inclui `'sugestoes_enviadas'` (só as horas) — copiar a versão mais recente da função.
- Função `sugestoes` (Deno, `verify_jwt` desligado, como `lembretes`): CORS igual a `lembretes`; `POST { tipo, texto, contexto: { userAgent, versao, largura } }`; `Authorization: Bearer` → `admin.auth.getUser`; 401 sem sessão; valida tipo e texto (10–2000, `trim`), corta cada campo do contexto a 300; 429 `{ erro: 'Já enviaste 5 mensagens hoje. Tenta amanhã.' }` com ≥5 linhas nas últimas 24 h; 503 `{ erro: 'As sugestões ainda não estão ligadas.' }` sem `GMAIL_USER`/`GMAIL_APP_PASSWORD`; envia com `nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth })`, `from: "No Excuses" <GMAIL_USER>`, `to: GMAIL_USER`, `replyTo` = email da conta, assunto `[No Excuses] Sugestão — <nome>` ou `[No Excuses] Problema — <nome>` (nome de `profiles.display_name`, senão o email), corpo só texto (tipo, texto, nome, email, data Lisboa, contexto); **só depois** de `sendMail` resolver insere em `feedback_log` e responde `200 { ok: true }`; falha de envio → 502 `{ erro: 'Não foi possível enviar agora. Tenta mais tarde.' }` (nada inserido).
- Site: `validarSugestao(texto: string): string | null` (mensagem de erro PT ou null); `Dados.enviarSugestao: (s: { tipo: 'sugestao' | 'problema'; texto: string; contexto: { userAgent: string; versao: string; largura: number } }) => Promise<Resultado<null>>` via `cliente.functions.invoke('sugestoes', { body })`, lendo `erro` do corpo JSON em `FunctionsHttpError`.
- `EnviarSugestao`: escolha Sugestão / Algo não funciona (radio), `textarea` com contador `N/2000`, aviso «Vai junto: o teu nome e email (para te podermos responder), a versão da app e o tipo de telemóvel.», botão Enviar com `emCurso`; sucesso → «Obrigado! A tua mensagem foi enviada.» e caixa vazia; erro → mensagem em `role="alert"` e o texto fica.

- [ ] **Step 1: Testes** `validar.test.ts` (9 caracteres → erro; 2001 → erro; «  ok ok ok  » 10 depois do trim → null). `EnviarSugestao.test.tsx`: envia com o contexto (versão = `__DATA_DA_VERSAO__`), toque duplo → 1 envio, erro do servidor → alerta + texto mantido, sucesso → caixa vazia. Teste SQL `sugestoes.sql`: `authenticated` não lê nem escreve `feedback_log`; `export_my_data` tem `sugestoes_enviadas`.
- [ ] **Step 2:** `npm test -- sugest` → FALHA.
- [ ] **Step 3:** Implementar site, migração, função. Política de privacidade: parágrafo «Sugestões: o que escreves, o teu nome e email, a versão da app e o tipo de telemóvel são enviados por email para a conta Gmail da app (Google). Guardamos só a hora de cada envio, para o limite de 5 por dia.»
- [ ] **Step 4:** `npm test`, `npm run test:e2e`, `npm run build` verdes.
- [ ] **Step 5:** Commit `Sugestoes: escrever na app, o servidor envia para o Gmail da app`.

### Task 7: Aplicar, verificar e publicar

- [ ] **Step 1:** Perguntar ao Guilherme: aplica ele as migrações `20261217_metas_por_semana.sql` e `20261217b_sugestoes.sql` no painel, ou aplico eu com `apply_migration`.
- [ ] **Step 2:** Correr com `execute_sql` `metas_por_semana.sql`, `sugestoes.sql`, `pausa_streak.sql`, `lembretes.sql`, `bot.sql`: todas as linhas `OK`. `get_advisors` (security): só os avisos já conhecidos + INFO de `feedback_log` sem políticas.
- [ ] **Step 3:** Publicar a função `sugestoes` (`deploy_edge_function`, `verify_jwt: false`). Sem segredos: `curl` com sessão inválida → 401; (o 503 vê-se pela app).
- [ ] **Step 4:** Passo manual dele: palavra-passe de aplicação nova na conta Gmail da app → Supabase → Edge Functions → Secrets: `GMAIL_USER`, `GMAIL_APP_PASSWORD`. Depois: enviar uma sugestão de teste; ver nos registos (`get_logs` edge-function) o 200 e ele confirma no Gmail. Se a porta 465 falhar: parar e propor a abordagem A.
- [ ] **Step 5:** Push do site e do bot; confirmar a CI verde pela API `actions/runs` e que o JS publicado contém `sugestoes` e `definicoes`.
- [ ] **Step 6:** Atualizar `CLAUDE.md` (item novo + lições) e commit no repo do bot.
