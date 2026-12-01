import { useAuth } from './auth/contexto'
import { EcraAuth } from './auth/EcraAuth'
import { NovaSenha } from './auth/NovaSenha'
import { ComPerfil } from './ComPerfil'

/** O "porteiro": decide o que mostrar consoante a pessoa está ou não autenticada. */
export default function Raiz() {
  const { estado } = useAuth()

  switch (estado.tipo) {
    case 'a-carregar':
      return (
        <div className="app splash" role="status">
          A carregar…
        </div>
      )
    case 'sem-sessao':
      return <EcraAuth />
    case 'recuperar-senha':
      return <NovaSenha />
    case 'autenticado':
      return <ComPerfil />
  }
}
