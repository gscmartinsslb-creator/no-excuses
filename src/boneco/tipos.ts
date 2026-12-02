/* Tipos do boneco: como se descreve uma pose e uma animação. */

export type Lado = 'e' | 'd'

/**
 * Um membro (perna ou braço) é descrito pelo sítio onde fica a ponta (pé ou mão) e para onde dobra o meio
 * (joelho ou cotovelo). Os ossos têm sempre o mesmo comprimento: a cinemática inversa trata do resto.
 */
export type Membro = {
  /** Onde fica a ponta, para a frente (x) e para cima (y), em metros. */
  x: number
  y: number
  /** Distância ao plano do meio do corpo, para fora. Nas poses "mundo" é absoluta; nas "raiz" soma-se à da articulação. */
  z?: number
  /** "mundo": coordenadas do chão. "raiz": relativas ao ombro (braço) ou à anca (perna). */
  ref?: 'mundo' | 'raiz'
  /** Para onde dobra o joelho/cotovelo: [frente, cima, fora]. */
  polo?: readonly [number, number, number]
}

export type Pose = {
  /** Posição da pélvis no mundo (frente, cima). */
  pelve: readonly [number, number]
  /** Inclinação do tronco em graus: 0 = em pé, 90 = deitado para a frente, -90 = deitado de costas (cabeça para trás). */
  tronco: number
  /** Inclinação da cabeça em relação ao tronco, em graus (+ = para a frente). */
  pescoco?: number
  /** Rotação do corpo à volta da coluna (prancha lateral), em graus. */
  rolagem?: number
  /** Ângulo dos pés em graus (0 = a apontar para a frente na horizontal, + = ponta para cima). Sem valor, vai sozinho. */
  pe?: number
  /** Os dois lados iguais. Se forem diferentes, dá-se cada lado em separado (e este pode faltar). */
  perna?: Membro
  braco?: Membro
  pernaE?: Membro
  pernaD?: Membro
  bracoE?: Membro
  bracoD?: Membro
}

export type Adereco =
  /** Barra com pesos, segura pelas duas mãos. */
  | { tipo: 'barra'; placas?: boolean }
  /** Um haltere em cada mão. */
  | { tipo: 'halteres'; lado?: Lado }
  /** Barra fixa (ou barra do rack) a uma altura. */
  | { tipo: 'barraFixa'; x: number; y: number }
  /** Paralelas (fundos): duas barras ao longo do corpo, centradas em x, a uma altura. */
  | { tipo: 'paralelas'; x: number; y: number }
  /** Banco, caixa ou assento: uma superfície que vai de um ponto a outro. */
  | { tipo: 'banco'; de: readonly [number, number]; ate: readonly [number, number]; largura?: number; pernas?: boolean }
  /** Plataforma onde os pés empurram (prensa de pernas): acompanha os pés. */
  | { tipo: 'plataforma' }
  /** Pega de polia presa a um ponto fixo: uma linha da mão até esse ponto. */
  | { tipo: 'cabo'; x: number; y: number }

export type Animacao = {
  id: string
  /** Nome curto do movimento, para a descrição acessível. */
  nome: string
  /** As poses por que passa, em ciclo (a última volta à primeira). Duas poses = vai e volta. */
  chaves: readonly Pose[]
  /** Duração de cada passagem de uma pose para a seguinte. */
  segundos?: number
  adereco?: readonly Adereco[]
  /** Ângulo de câmara inicial (0 = de lado, 90 = de frente). */
  vista?: number
  /** Desloca o desenho para os lados (em metros) para o boneco ficar centrado. */
  centroX?: number
}

/* ——— Pose já completa (sem valores por omissão), pronta a interpolar. ——— */

export type MembroResolvido = {
  x: number
  y: number
  z: number
  ref: 'mundo' | 'raiz'
  polo: readonly [number, number, number]
}

export type PoseResolvida = {
  pelve: readonly [number, number]
  tronco: number
  pescoco: number
  rolagem: number
  /** null = automático. */
  pe: number | null
  pernaE: MembroResolvido
  pernaD: MembroResolvido
  bracoE: MembroResolvido
  bracoD: MembroResolvido
}
