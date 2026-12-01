// Função de servidor "lembretes" (Supabase Edge Function, Deno). Três ações:
//  - "chave":  devolve a chave PÚBLICA das notificações (o site precisa dela para pedir a subscrição);
//  - "teste":  envia uma notificação de teste aos telemóveis de quem está com sessão iniciada;
//  - "enviar": chamada de 15 em 15 minutos pelo agendador (pg_cron); só com o segredo certo.
// As chaves são geradas aqui, na primeira vez, e guardadas na base de dados (tabela push_config, só o servidor lê).
// Já publicada no projeto Supabase "no-excuses" (verify_jwt desligado: esta função faz a sua própria autenticação).
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

// O contacto que vai nas notificações é o endereço do site (nunca o email de ninguém).
const SITE = 'https://gscmartinsslb-creator.github.io/no-excuses/'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (corpo: unknown, estado = 200) =>
  new Response(JSON.stringify(corpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } })

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

type Configuracao = { public_key: string; private_key: string; cron_secret: string }

async function configuracao(): Promise<Configuracao> {
  let { data } = await admin.rpc('get_push_config')
  let c = data?.[0]
  if (!c?.public_key) {
    const chaves = webpush.generateVAPIDKeys()
    await admin.rpc('init_push_config', { p_public: chaves.publicKey, p_private: chaves.privateKey })
    ;({ data } = await admin.rpc('get_push_config'))
    c = data?.[0]
  }
  if (!c?.public_key || !c.private_key || !c.cron_secret) throw new Error('Configuração das notificações em falta')
  return c as Configuracao
}

/** Comparação em tempo constante (não deixa adivinhar o segredo pelo tempo de resposta). */
function iguais(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diferenca = 0
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diferenca === 0
}

type Subscricao = { endpoint: string; p256dh: string; auth: string }

async function enviar(sub: Subscricao, mensagem: { title: string; body: string }): Promise<'ok' | 'removida' | 'falhou'> {
  try {
    await webpush.sendNotification(
      { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
      JSON.stringify({ ...mensagem, url: SITE }),
      { TTL: 3600 },
    )
    return 'ok'
  } catch (erro) {
    const estado = (erro as { statusCode?: number }).statusCode
    if (estado === 404 || estado === 410) {
      // O telemóvel já não aceita notificações (app desinstalada ou permissão retirada): esquece-o.
      await admin.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      return 'removida'
    }
    console.error('Falha ao enviar notificação', estado)
    return 'falhou'
  }
}

function contar(resultados: string[]) {
  return {
    enviadas: resultados.filter((r) => r === 'ok').length,
    removidas: resultados.filter((r) => r === 'removida').length,
    falhadas: resultados.filter((r) => r === 'falhou').length,
  }
}

Deno.serve(async (pedido) => {
  if (pedido.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (pedido.method !== 'POST') return json({ erro: 'Método não permitido' }, 405)

  let corpo: { acao?: unknown } = {}
  try {
    corpo = await pedido.json()
  } catch {
    // sem corpo: ação desconhecida
  }

  try {
    const c = await configuracao()
    webpush.setVapidDetails(SITE, c.public_key, c.private_key)

    if (corpo.acao === 'chave') return json({ chave: c.public_key })

    if (corpo.acao === 'teste') {
      const token = (pedido.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
      const { data } = await admin.auth.getUser(token)
      if (!data?.user) return json({ erro: 'Sessão necessária' }, 401)
      const { data: subs } = await admin
        .from('push_subscriptions')
        .select('endpoint, p256dh, auth')
        .eq('user_id', data.user.id)
      const resultados = await Promise.all(
        (subs ?? []).map((s) => enviar(s, { title: 'Lembretes ativos', body: 'Se estás a ler isto, as notificações funcionam.' })),
      )
      return json(contar(resultados))
    }

    if (corpo.acao === 'enviar') {
      if (!iguais(pedido.headers.get('x-cron-secret') ?? '', c.cron_secret)) return json({ erro: 'Não autorizado' }, 401)
      const { data, error } = await admin.rpc('due_reminders', { p_now: new Date().toISOString() })
      if (error) throw error
      const linhas = (data ?? []) as Array<Subscricao & { title: string; body: string }>
      const resultados = await Promise.all(linhas.map((l) => enviar(l, { title: l.title, body: l.body })))
      return json(contar(resultados))
    }

    return json({ erro: 'Ação desconhecida' }, 400)
  } catch (erro) {
    console.error(erro)
    return json({ erro: 'Erro interno' }, 500)
  }
})
