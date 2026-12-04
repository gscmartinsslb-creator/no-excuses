/** Política de privacidade em linguagem simples. Tem de refletir SEMPRE o que a app faz de facto (ver CLAUDE.md, Fase 9). */
export function PoliticaDePrivacidade() {
  return (
    <div className="politica">
      <p className="muted">Última atualização: dezembro de 2026.</p>

      <h3>Quem trata os teus dados</h3>
      <p>
        O No Excuses é um projeto pessoal, gratuito, feito por Guilherme (Portugal). Para qualquer pedido sobre os teus
        dados, fala com quem te convidou: essa pessoa chega até ao responsável. Podes ainda apresentar queixa à CNPD
        (Comissão Nacional de Proteção de Dados).
      </p>

      <h3>Que dados guardamos</h3>
      <ul>
        <li>Conta: email, nome e palavra-passe (esta fica cifrada; nem nós a conseguimos ler).</li>
        <li>Questionário: objetivo, nível, dias, equipamento e duração do treino.</li>
        <li>
          Dados do corpo (idade, altura, peso e sexo): só se quiseres e com o teu consentimento. Servem apenas para calcular
          as metas de calorias e proteína.
        </li>
        <li>Treinos e séries que registas (exercício, repetições, carga), as notas curtas que escreves sobre um exercício num dia, as semanas que pausas no streak, e os exercícios que crias.</li>
        <li>Comida que registas (nome, quantidade, calorias e proteína) e as tuas metas.</li>
        <li>
          Bem-estar, só se aceitares (consentimento explícito, por serem dados de saúde): horas de sono e como dormiste,
          peso e cintura, energia, humor e as notas que escreveres no diário.
        </li>
        <li>
          Amigos, só se aceitares: um código de amigo, quem aceitaste como amigo e os desafios de treino em que entras. Os teus
          amigos veem o teu nome, os dias em que treinaste esta semana e este mês e a tua meta semanal; nunca veem pesos,
          comida, sono, medidas nem notas. Ninguém te encontra por nome ou email.
        </li>
        <li>Frases favoritas e as definições dos lembretes.</li>
        <li>
          Sugestões que envias: guardamos só a hora de cada envio (para o limite de 5 por dia). O texto não fica na base de
          dados; vai por email (ver abaixo).
        </li>
        <li>
          Se ativares os lembretes: o endereço de notificações do teu telemóvel (não é o teu número nem o teu email).
        </li>
      </ul>

      <h3>Para que servem</h3>
      <p>
        Apenas para a app funcionar: mostrar o teu plano e progresso, calcular metas, enviar os lembretes que pedires.
        Não vendemos dados, não há publicidade e não usamos os teus dados para treinar IA.
      </p>

      <h3>Quem mais os vê</h3>
      <ul>
        <li>Supabase (base de dados e contas), servidores na União Europeia (Paris).</li>
        <li>GitHub Pages (onde o site está alojado): vê o endereço IP de quem abre o site, como qualquer site.</li>
        <li>
          Google, só se ativares os lembretes: o serviço de notificações do Android passa as notificações ao teu
          telemóvel.
        </li>
        <li>
          Have I Been Pwned, quando crias uma palavra-passe: recebe apenas 5 caracteres de um resumo (hash) da palavra-passe,
          nunca a palavra-passe, e serve para te avisar se ela já apareceu numa fuga de dados.
        </li>
        <li>
          Google (Gmail), só se enviares uma sugestão ou um erro: o que escreves, o teu nome e email, a versão da app e o tipo
          de telemóvel vão por email para a conta Gmail da app, para lermos e te podermos responder.
        </li>
        <li>
          Open Food Facts, só se pesquisares um alimento ou ler um código de barras: o texto que escreves ou o número do
          código é enviado para lá. As fotos da câmara nunca saem do telemóvel.
        </li>
      </ul>

      <h3>Cookies e armazenamento</h3>
      <p>
        Não usamos cookies de rastreio nem estatísticas. O telemóvel guarda a tua sessão e uma cópia do teu último plano e
        treino (para abrir sem internet). Isto apaga-se ao terminares a sessão.
      </p>

      <h3>Durante quanto tempo</h3>
      <p>Enquanto tiveres conta. Ao apagares a conta, tudo é apagado de imediato e sem volta.</p>

      <h3>Os teus direitos</h3>
      <ul>
        <li>Acesso e portabilidade: Conquistas → Privacidade e dados → «Descarregar os meus dados».</li>
        <li>Retificação: podes alterar o plano e as metas na app.</li>
        <li>Retirar o consentimento dos dados do corpo: «Apagar dados do corpo» (apaga também os registos de peso).</li>
        <li>Retirar o consentimento do bem-estar: «Retirar consentimento do bem-estar» (apaga sono, peso e diário).</li>
        <li>Retirar o consentimento dos amigos: «Retirar partilha com amigos» (apaga o código, as amizades e os desafios que criaste).</li>
        <li>Apagamento: «Apagar a minha conta».</li>
      </ul>

      <h3>Idade e saúde</h3>
      <p>
        A app é para maiores de 16 anos. Não substitui médico, nutricionista ou treinador: as metas e os planos são
        sugestões gerais.
      </p>
    </div>
  )
}
