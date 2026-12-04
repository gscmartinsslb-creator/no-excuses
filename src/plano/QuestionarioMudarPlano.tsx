import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDados } from '../dados/contexto'
import { Onboarding } from '../onboarding/Onboarding'
import type { Rascunho } from '../onboarding/rascunho'
import { rascunhoDasRespostas } from '../onboarding/rascunhoAtual'
import { useProgresso } from '../progresso/contexto'
import { usePlano, usePlanoAcoes } from './contexto'

type Estado =
  | { tipo: 'a-carregar' }
  | { tipo: 'erro'; erro: string }
  | { tipo: 'pronto'; inicial: Rascunho }
  | { tipo: 'a-atualizar' }

/**
 * Ecrã #/mudar-plano: o questionário já preenchido com as respostas atuais, DENTRO da app.
 * Por estar dentro da app, o descanso entre séries continua a contar (e a avisar), e o gesto
 * de voltar do Android (ou tocar noutro separador) sai daqui sem mudar nada, como «Cancelar».
 */
export function QuestionarioMudarPlano() {
  const dados = useDados()
  const plano = usePlano()
  const acoes = usePlanoAcoes()
  const progresso = useProgresso()
  const navigate = useNavigate()
  const location = useLocation()
  const [estado, setEstado] = useState<Estado>({ tipo: 'a-carregar' })
  // Os dias da semana vêm do plano que existia ao abrir; não se volta a carregar se o plano mudar depois.
  const diasAoAbrir = useRef(plano.dias.map((d) => d.diaSemana))

  useEffect(() => {
    let ativo = true
    void dados.carregarRespostas().then((r) => {
      if (!ativo) return
      if (!r.ok) setEstado({ tipo: 'erro', erro: r.erro })
      else if (!r.valor) setEstado({ tipo: 'erro', erro: 'Não encontrei as tuas respostas ao questionário.' })
      else setEstado({ tipo: 'pronto', inicial: rascunhoDasRespostas(r.valor, diasAoAbrir.current) })
    })
    return () => {
      ativo = false
    }
  }, [dados])

  /** Volta para onde estava (as Definições); se abriu este ecrã diretamente, vai para as Definições. */
  function voltar() {
    if (location.key !== 'default') navigate(-1)
    else navigate('/definicoes', { replace: true })
  }

  async function concluido() {
    setEstado({ tipo: 'a-atualizar' })
    // O plano novo já está guardado: lê-se de novo (com os ids da base) e o progresso (a meta de cada semana).
    const [r] = await Promise.all([acoes ? acoes.recarregarPlano() : Promise.resolve({ ok: true as const, valor: null }), progresso.atualizar()])
    if (!r.ok) {
      setEstado({ tipo: 'erro', erro: r.erro })
      return
    }
    navigate('/', { replace: true })
  }

  if (estado.tipo === 'pronto') {
    return <Onboarding embutido inicial={estado.inicial} aoConcluir={() => void concluido()} aoCancelar={voltar} />
  }

  return (
    <>
      <h1 className="page-title">Mudar o meu plano</h1>
      {estado.tipo === 'erro' ? (
        <div className="card card--padded">
          <p className="alert alert--error" role="alert">
            {estado.erro}
          </p>
          <button type="button" className="btn" onClick={voltar}>
            Voltar
          </button>
        </div>
      ) : (
        <p className="muted" role="status">
          {estado.tipo === 'a-atualizar' ? 'A preparar o teu plano novo…' : 'A carregar as tuas respostas…'}
        </p>
      )}
    </>
  )
}
