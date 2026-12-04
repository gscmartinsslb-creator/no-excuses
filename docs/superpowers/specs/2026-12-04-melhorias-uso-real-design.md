# Melhorias para o uso real (2026-12-04)

## Porquê
Em 2026-12-04 a base tinha 3 contas, 1 pessoa com treinos e 2 treinos registados no total. O site tem funcionalidades a mais à vista e faltam pequenas coisas que fazem desistir no dia a dia. Objetivo: tornar o uso diário mais fácil e dar aos amigos uma forma de dizer o que corre mal, antes de construir mais funcionalidades grandes.

## Objetivos
1. **Enviar sugestão ou erro** de dentro da app, que chega por email ao Gmail da app.
2. **Recentes na comida**: repetir um alimento já registado com um toque.
3. **Mudar o meu plano**: voltar ao questionário e gerar um plano novo, sem estragar o streak do passado.
4. **Definições**: tirar a configuração de Conquistas para um ecrã próprio.

## Fora de âmbito (de propósito)
Registo de treinos sem rede; «copiar a refeição de ontem»; levar os exercícios próprios para o plano novo; responder às sugestões dentro da app; vídeos.

## Falhanço mesmo que funcione
- Uma sugestão perde-se sem a pessoa saber (tem de ver «enviada» só quando o email saiu, e um erro claro quando não).
- Mudar de plano faz cair o streak de semanas que já estavam cumpridas.
- Alguma secção some ao mudar para Definições.

## Abordagens consideradas (sugestões)
- **A) A app de email da pessoa (mailto + endereço + copiar):** pronta sem passos manuais, mas a pessoa sai da app e o mailto falha em alguns telemóveis.
- **B) Caixa de texto na app; o servidor envia o email (escolhida pelo Guilherme).** Mais fácil para quem escreve e traz o nome e o email da conta para se poder responder. Custo: um passo manual dele (segredo no painel) e uma peça a mais no servidor.
- Guardar só na base de dados foi posto de lado: ele quer receber por email.

## Desenho

### 1. Sugestões (B)
- Em Definições, «Enviar sugestão ou erro»: escolher **Sugestão** ou **Algo não funciona**, texto de 10 a 2000 caracteres, botão Enviar (com guarda contra toque duplo).
- Vai junto, e diz-se à pessoa antes de enviar: nome e email da conta (para responder), versão da app, browser/telemóvel (o `userAgent`).
- Nova função de servidor `sugestoes` (Edge Function): exige sessão; envia por **SMTP do Gmail na porta 465** (as portas 25 e 587 estão bloqueadas nas Edge Functions; a 465 não aparece na lista de bloqueadas, **por confirmar no envio real**). De e para o Gmail da app; `Reply-To` = email da pessoa; assunto `[No Excuses] Sugestão|Problema — <nome>`.
- Segredos só no painel do Supabase (Edge Functions → Secrets), nunca no chat nem no repo: `GMAIL_USER` e `GMAIL_APP_PASSWORD` (uma palavra-passe de aplicação nova da conta Gmail da app).
- Limite: **5 por pessoa por dia**. Tabela `feedback_log` (user_id, created_at; só a hora, **não guarda o texto**), RLS sem políticas (só o servidor escreve/lê).
- «Enviada» só depois de o servidor confirmar que o email saiu; em erro, o texto fica na caixa para tentar outra vez.
- Política de privacidade: o texto e o email da conta vão para o Gmail da app (Google). CSP: o endereço das funções do Supabase já está permitido.
- Se a porta 465 ou o Gmail recusarem a partir do servidor: plano de recurso = abordagem A.

### 2. Recentes na comida
- No ecrã de adicionar alimento, no topo, «Recentes»: até **8** alimentos diferentes (pelo nome, sem diferenciar maiúsculas/acentos), os mais recentes dos últimos **30 dias** da própria pessoa.
- Tocar enche o formulário com o nome e a **última quantidade**; se o registo tinha gramas, calcula por 100 g e recalcula ao mudar as gramas; se não tinha gramas, repete as calorias e a proteína tal como estavam. A pessoa confirma com «Adicionar» (a refeição é a que está a adicionar).
- Leitura direta de `food_logs` (a RLS já deixa ler as próprias linhas). Sem mudanças na base. Se não carregar, o ecrã funciona como hoje (sem a secção).

### 3. Mudar o meu plano
- Em Definições, «Mudar o meu plano» → confirmação que explica: o plano novo substitui o atual; **exercícios próprios e mudanças feitas ao plano ficam no plano antigo**; treinos, séries, recordes, medalhas e XP ficam. Depois abre o questionário **já preenchido com as respostas atuais**, com «Cancelar» para voltar sem mudar nada.
- A base já faz isto (`save_onboarding` arquiva o plano ativo e cria outro; os planos guardam `days_per_week` e `created_at`).
- **Meta de cada semana = dias do plano que estava ativo na segunda-feira dessa semana** (semanas antes do primeiro plano usam o primeiro). Mudar a meio da semana só conta a partir da segunda seguinte.
- Esta regra muda nos **3 sítios do streak** juntos: `src/progresso/streak.ts` (e XP/medalhas que usam semanas cumpridas), o bot (`resumo_supabase.py`; `bot_resumo` passa a devolver o histórico de metas) e `due_reminders` (meta em risco). Testes espelhados no site e no bot; testes SQL novos.
- Migração nova (`bot_resumo`, `due_reminders`, leitura do histórico de planos). **Aplicada por ele no painel ou por mim pelo conector, como ele preferir.**

### 4. Definições
- Ícone ⚙ no cabeçalho (nome acessível «Definições»), novo ecrã `#/definicoes` com botão para voltar.
- Passam para lá: Enviar sugestão (nova), Mudar o meu plano (nova), Aspeto, Preferências do treino, Lembretes, Semana de pausa, Instalar a app, Privacidade e dados, Conta (visita guiada, terminar sessão).
- Conquistas fica com: nível, semanas, recordes, medalhas, calendário, séries por músculo.
- Atualizar a visita guiada (passo de Conquistas menciona onde estão as definições) e os testes que procuram estas secções em Conquistas. Axe em claro e escuro no ecrã novo.

## Passos manuais do Guilherme
1. Criar uma palavra-passe de aplicação nova na conta Gmail da app e colá-la no painel do Supabase como `GMAIL_APP_PASSWORD` (e `GMAIL_USER`).
2. Aplicar a migração (ou autorizar-me).
3. Testar no telemóvel: enviar uma sugestão e vê-la chegar ao Gmail.

## Deixado ao construtor
Textos exatos dos ecrãs, ordem das secções em Definições, biblioteca SMTP em Deno (verificar que funciona na Edge Function antes de dar por bom).
