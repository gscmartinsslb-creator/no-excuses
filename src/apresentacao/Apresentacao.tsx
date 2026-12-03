import { Dumbbell, Flame, ShieldCheck, Users, Utensils, WifiOff } from 'lucide-react'
import { useState } from 'react'
import { BonecoExercicio } from '../boneco/BonecoExercicio'
import { animacaoDoExercicio } from '../boneco/mapa'
import { PoliticaDePrivacidade } from '../privacidade/PoliticaDePrivacidade'
import { CONTACTO_TREINADORES } from './contacto'
import './apresentacao.css'

const EXERCICIO_DE_DESTAQUE = 'agachamento-barra'

/**
 * O endereço aparece escrito (para quem não tem uma app de email que abra a ligação, como no computador),
 * com um botão para o copiar e outro que tenta abrir a app de email.
 */
function ContactoTreinadores({ endereco }: { endereco: string }) {
  const [copiado, setCopiado] = useState(false)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(endereco)
      setCopiado(true)
    } catch {
      setCopiado(false) // sem permissão: o endereço continua escrito para ser copiado à mão
    }
  }

  return (
    <div className="apresentacao-contacto">
      <p>
        Queres usá-lo com os teus alunos? Escreve-nos para: <strong className="apresentacao-endereco">{endereco}</strong>
      </p>
      <div className="apresentacao-acoes">
        <button type="button" className="btn" onClick={copiar}>
          {copiado ? 'Endereço copiado' : 'Copiar endereço'}
        </button>
        <a className="btn" href={`mailto:${endereco}?subject=Quero%20testar%20como%20treinador`}>
          Abrir o email
        </a>
      </div>
      <p className="muted" role="status">
        {copiado ? 'Copiado. Cola-o na tua app de email.' : ''}
      </p>
    </div>
  )
}

/**
 * Página que a pessoa vê antes de entrar (uma vez por telemóvel). Só diz o que a app já faz:
 * sem números de utilizadores, testemunhos nem preços inventados.
 */
export function Apresentacao({
  onComecar,
  onEntrar,
  onExperimentar,
}: {
  onComecar: () => void
  onEntrar: () => void
  /** Abre a demonstração do painel do treinador (alunos fictícios, sem conta). */
  onExperimentar: () => void
}) {
  const animacao = animacaoDoExercicio(EXERCICIO_DE_DESTAQUE)

  return (
    <div className="apresentacao">
      <main className="apresentacao-miolo">
        <header className="apresentacao-topo">
          <span className="wordmark">
            <span className="wordmark-mark" aria-hidden="true">
              <Dumbbell size={16} strokeWidth={2.5} />
            </span>
            No Excuses
          </span>
          <button type="button" className="btn" onClick={onEntrar}>
            Entrar
          </button>
        </header>

        <section className="apresentacao-hero" aria-labelledby="ap-titulo">
          <div>
            <h1 id="ap-titulo">Sem desculpas. Só treinos que cumpres.</h1>
            <p className="apresentacao-lead">
              Um plano feito para ti, um boneco que mostra o gesto e um streak que não te deixa faltar. Em português, sem
              anúncios. Grátis para já.
            </p>
            <div className="apresentacao-acoes">
              <button type="button" className="cta" onClick={onComecar}>
                Começar
              </button>
              <button type="button" className="btn" onClick={onExperimentar}>
                Sou treinador: experimentar
              </button>
              <button type="button" className="btn btn--ghost" onClick={onEntrar}>
                Já tenho conta
              </button>
            </div>
            <p className="muted apresentacao-nota">Por agora o registo é só com código de convite.</p>
          </div>
          {animacao ? (
            <div className="apresentacao-boneco">
              <BonecoExercicio animacao={animacao} nomeDoExercicio="Agachamento com barra" />
            </div>
          ) : null}
        </section>

        <section className="apresentacao-seccao" aria-labelledby="ap-como">
          <h2 id="ap-como">Como funciona</h2>
          <ol className="apresentacao-passos">
            <li>
              <span className="apresentacao-numero" aria-hidden="true">
                1
              </span>
              <div>
                <strong>Respondes a 7 perguntas</strong>
                <span>Objetivo, nível, dias por semana, equipamento e quanto tempo tens.</span>
              </div>
            </li>
            <li>
              <span className="apresentacao-numero" aria-hidden="true">
                2
              </span>
              <div>
                <strong>Recebes o teu plano</strong>
                <span>Feito por regras, com exercícios verificados. Nunca inventado por inteligência artificial.</span>
              </div>
            </li>
            <li>
              <span className="apresentacao-numero" aria-hidden="true">
                3
              </span>
              <div>
                <strong>Treinas e registas</strong>
                <span>Séries, cargas, recordes e streak. Vês a tua evolução semana a semana.</span>
              </div>
            </li>
          </ol>
        </section>

        <section className="apresentacao-seccao" aria-labelledby="ap-tem">
          <h2 id="ap-tem">O que já tem</h2>
          <ul className="apresentacao-lista">
            <li>
              <Flame size={20} aria-hidden="true" />
              <div>
                <strong>Streak e meta semanal</strong>
                <span>Contas treinos seguidos e cumpres a meta em qualquer dia da semana. Há uma semana de pausa quando precisas.</span>
              </div>
            </li>
            <li>
              <Dumbbell size={20} aria-hidden="true" />
              <div>
                <strong>Boneco animado em cada exercício</strong>
                <span>Uma ilustração do gesto, que podes rodar. Não substitui um treinador.</span>
              </div>
            </li>
            <li>
              <Users size={20} aria-hidden="true" />
              <div>
                <strong>Amigos e desafios</strong>
                <span>Ligas-te por código e comparam só dias treinados. Nunca cargas nem comida.</span>
              </div>
            </li>
            <li>
              <Utensils size={20} aria-hidden="true" />
              <div>
                <strong>Comida, sono e peso</strong>
                <span>Registo opcional, para quem quer ver o quadro todo.</span>
              </div>
            </li>
            <li>
              <WifiOff size={20} aria-hidden="true" />
              <div>
                <strong>Instalas no telemóvel</strong>
                <span>Abres o último treino mesmo sem internet. Modo claro e escuro.</span>
              </div>
            </li>
            <li>
              <ShieldCheck size={20} aria-hidden="true" />
              <div>
                <strong>Os teus dados são teus</strong>
                <span>Descarregas ou apagas tudo quando quiseres. Sem anúncios.</span>
              </div>
            </li>
          </ul>
        </section>

        <section className="apresentacao-treinadores" aria-labelledby="ap-treinadores">
          <span className="apresentacao-selo">Em construção</span>
          <h2 id="ap-treinadores">És treinador?</h2>
          <p>
            Experimenta já o painel, sem criar conta, com 6 alunos inventados: vês a adesão, a força, o sono, o peso e a
            comida de cada um, em tabelas e gráficos. O painel real, com os teus alunos e só com o consentimento deles,
            está em construção e procuramos treinadores para o testar connosco.
          </p>
          <button type="button" className="cta apresentacao-experimentar" onClick={onExperimentar}>
            Experimentar já, sem conta
          </button>
          {CONTACTO_TREINADORES ? <ContactoTreinadores endereco={CONTACTO_TREINADORES} /> : null}
        </section>

        <footer className="apresentacao-rodape">
          <details className="apresentacao-politica">
            <summary>Política de privacidade</summary>
            <PoliticaDePrivacidade />
          </details>
          <button type="button" className="btn btn--ghost" onClick={onEntrar}>
            Já tenho conta
          </button>
        </footer>
      </main>
    </div>
  )
}
