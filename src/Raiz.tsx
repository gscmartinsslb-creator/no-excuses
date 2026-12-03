import { useState } from 'react'
import { Apresentacao } from './apresentacao/Apresentacao'
import { apresentacaoJaVista, marcarApresentacaoVista } from './apresentacao/estado'
import { useAuth } from './auth/contexto'
import { EcraAuth } from './auth/EcraAuth'
import { NovaSenha } from './auth/NovaSenha'
import { ComPerfil } from './ComPerfil'
import { PainelTreinadorDemo } from './demo/PainelTreinadorDemo'

/** O "porteiro": decide o que mostrar consoante a pessoa está ou não autenticada. */
export default function Raiz() {
  const { estado } = useAuth()
  // A apresentação só aparece à primeira vez; qualquer botão dela leva ao ecrã de entrada e guarda que já foi vista.
  // O endereço direto «…/#/entrar» salta a apresentação (é a versão anterior do site, sempre acessível).
  const [vista, setVista] = useState(() => apresentacaoJaVista() || window.location.hash.startsWith('#/entrar'))
  const [modoInicial, setModoInicial] = useState<'entrar' | 'criar'>('entrar')

  // A demonstração do painel do treinador (alunos fictícios, sem conta). O endereço «…/#/demo» abre-a logo.
  const [demo, setDemo] = useState(() => window.location.hash.startsWith('#/demo'))
  function sairDaDemo() {
    if (window.location.hash.startsWith('#/demo')) window.history.replaceState(null, '', window.location.pathname)
    setDemo(false)
  }

  function sair(modo: 'entrar' | 'criar') {
    marcarApresentacaoVista()
    setModoInicial(modo)
    setVista(true)
  }

  switch (estado.tipo) {
    case 'a-carregar':
      return (
        <div className="app splash" role="status">
          A carregar…
        </div>
      )
    case 'sem-sessao':
      if (demo) return <PainelTreinadorDemo onSair={sairDaDemo} />
      return vista ? (
        <EcraAuth modoInicial={modoInicial} />
      ) : (
        <Apresentacao
          onComecar={() => sair('criar')}
          onEntrar={() => sair('entrar')}
          onExperimentar={() => setDemo(true)}
        />
      )
    case 'recuperar-senha':
      return <NovaSenha />
    case 'autenticado':
      return <ComPerfil />
  }
}
