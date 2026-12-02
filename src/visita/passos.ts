export type Passo = {
  /** O ecrã que a visita mostra enquanto explica. É também o separador que fica em destaque. */
  rota: '/' | '/treino' | '/comida' | '/bem-estar' | '/motivacao' | '/conquistas'
  titulo: string
  texto: string
}

/** Um passo por separador, pela ordem da barra de baixo. */
export const PASSOS: readonly Passo[] = [
  {
    rota: '/',
    titulo: 'Hoje',
    texto:
      'Aqui vês o treino de hoje, o teu streak e a meta da semana. Foste treinar? Carrega em «Fui ao ginásio». Cumpre a meta da semana, em qualquer dia, para o streak continuar.',
  },
  {
    rota: '/treino',
    titulo: 'Treino',
    texto:
      'Regista a carga e as repetições de cada série; fica guardado sozinho. Vês o que fizeste da última vez, um boneco mostra o movimento e podes juntar um exercício teu.',
  },
  {
    rota: '/comida',
    titulo: 'Comida',
    texto:
      'Regista o que comes em cada refeição e acompanha as calorias e a proteína do dia. Podes pesquisar alimentos ou ler o código de barras.',
  },
  {
    rota: '/bem-estar',
    titulo: 'Bem-estar',
    texto:
      'Sono, peso e diário: o que acontece fora do ginásio também conta. É opcional e só começa depois de aceitares guardar estes dados.',
  },
  {
    rota: '/motivacao',
    titulo: 'Motivação',
    texto: 'Uma frase por dia para ganhares balanço. Guarda as que mais gostares.',
  },
  {
    rota: '/conquistas',
    titulo: 'Conquistas',
    texto:
      'O teu nível, as medalhas e os recordes. Aqui também ligas os lembretes, instalas a app no telemóvel e geres a tua privacidade. Podes rever esta visita quando quiseres.',
  },
]
