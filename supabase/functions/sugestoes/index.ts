// Função de servidor "sugestoes" (Supabase Edge Function, Deno).
// SEM USO desde 2026-12-04: o site guarda as sugestões na base de dados (função send_feedback,
// migração 20261218_sugestoes_na_base.sql) porque a conta Gmail da app ficou bloqueada pela Google.
// Fica aqui (e publicada) para se voltar a ligar o email mais tarde, se se quiser.
// Quem tem sessão escreve uma sugestão ou um erro na app; esta função envia-a por email para o Gmail da app.
//  - Só com sessão iniciada (a função faz a sua própria autenticação: verify_jwt desligado, como "lembretes").
//  - No máximo 5 por pessoa em 24 horas (tabela feedback_log: guarda só a hora, nunca o texto).
//  - Envio por SMTP do Gmail na porta 465 (as portas 25 e 587 estão bloqueadas nas Edge Functions).
//  - Segredos só no painel do Supabase (Edge Functions → Secrets): GMAIL_USER e GMAIL_APP_PASSWORD.
//  - Reserva o lugar ANTES de enviar (reserve_feedback_slot, com bloqueio por pessoa: pedidos em simultâneo
//    não passam o limite); se o email não sair, liberta-o e a pessoa pode tentar outra vez.
//  - Tempos limite curtos para o Gmail: se não responder, a pessoa vê o erro em segundos, não em minutos.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6.9.16'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

const MIN = 10
const MAX = 2000
const POR_DIA = 5
const TIPOS: Record<string, string> = { sugestao: 'Sugestão', problema: 'Problema' }

/** Texto curto e numa só linha (para o contexto e o assunto). */
const curto = (valor: unknown, max = 300) => String(valor ?? '').replace(/[\r\n]+/g, ' ').slice(0, max)

Deno.serve(async (pedido) => {
  if (pedido.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (pedido.method !== 'POST') return json({ erro: 'Método não permitido' }, 405)

  try {
    const token = (pedido.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
    const { data: sessao } = await admin.auth.getUser(token)
    const pessoa = sessao?.user
    if (!pessoa) return json({ erro: 'Sessão necessária. Entra outra vez na app.' }, 401)

    let corpo: { tipo?: unknown; texto?: unknown; contexto?: Record<string, unknown> } = {}
    try {
      corpo = await pedido.json()
    } catch {
      // corpo inválido: tratado abaixo
    }
    const tipo = typeof corpo.tipo === 'string' ? TIPOS[corpo.tipo] : undefined
    const texto = typeof corpo.texto === 'string' ? corpo.texto.trim() : ''
    if (!tipo) return json({ erro: 'Escolhe se é uma sugestão ou um problema.' }, 400)
    if (texto.length < MIN || texto.length > MAX) return json({ erro: `A mensagem tem de ter entre ${MIN} e ${MAX} caracteres.` }, 400)

    const utilizador = Deno.env.get('GMAIL_USER')
    const palavraPasse = Deno.env.get('GMAIL_APP_PASSWORD')
    if (!utilizador || !palavraPasse) return json({ erro: 'As sugestões ainda não estão ligadas.' }, 503)

    const { data: lugar, error: erroReserva } = await admin.rpc('reserve_feedback_slot', { p_user: pessoa.id })
    if (erroReserva) throw erroReserva
    if (lugar === null) return json({ erro: `Já enviaste ${POR_DIA} mensagens hoje. Tenta amanhã.` }, 429)

    const { data: perfil } = await admin.from('profiles').select('display_name').eq('id', pessoa.id).maybeSingle()
    const email = pessoa.email ?? ''
    const nome = curto(perfil?.display_name || email || 'sem nome', 80)
    const contexto = corpo.contexto ?? {}
    const quando = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Europe/Lisbon' }).format(new Date())

    const transporte = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: utilizador, pass: palavraPasse },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    })
    try {
      await transporte.sendMail({
        from: `"No Excuses" <${utilizador}>`,
        to: utilizador,
        replyTo: email || undefined,
        subject: `[No Excuses] ${tipo} — ${nome}`,
        // Só texto (nunca HTML): o que a pessoa escreveu não pode virar código no email.
        text: [
          `${tipo} de ${nome} <${email}>`,
          `Enviada a ${quando} (Lisboa)`,
          '',
          texto,
          '',
          '---',
          `Versão da app: ${curto(contexto.versao, 40)}`,
          `Ecrã: ${curto(contexto.largura, 10)} px`,
          `Browser: ${curto(contexto.userAgent)}`,
          '',
          'Para responder, carrega em «Responder»: vai para o email da pessoa.',
        ].join('\n'),
      })
    } catch (erro) {
      console.error('Envio do email falhou', erro)
      await admin.rpc('release_feedback_slot', { p_id: lugar, p_user: pessoa.id })
      return json({ erro: 'Não foi possível enviar agora. Tenta mais tarde.' }, 502)
    }

    return json({ ok: true })
  } catch (erro) {
    console.error(erro)
    return json({ erro: 'Algo correu mal. Tenta outra vez dentro de instantes.' }, 500)
  }
})
