import { createContext, useContext } from 'react'
import type { Desafio, EstadoSocial, NovoDesafio, RespostaAoPedido } from '../amigos/tipos'
import type { Acesso, NovoCorpo, NovoDiario, NovoSono, RegistoCorpo, RegistoDiario, RegistoSono, TipoBemEstar } from '../bemestar/tipos'
import type { ConfigDeitar, ConfigLembretes, ResultadoDoTeste, SubscricaoPush } from '../lembretes/tipos'
import type { AlimentoRegistado, BaseDasMetas, MetasDiarias, NovoAlimento } from '../nutricao/tipos'
import type { NovoExercicioProprio, ParametrosExercicio, Plano } from '../plano/tipos'
import type { NotaDeExercicio, PontoHistorico, SerieRegistada, SeriesDoMusculo, TreinoRegistado, UltimaNota } from '../progresso/tipos'
import type { MetaDoPlano } from '../progresso/streak'
import type { NovaSugestao } from '../sugestoes/validar'
import type { PerfilResumo, RespostasGuardadas, RespostasOnboarding, Resultado } from './tipos'

/** Tudo o que o site pede à base de dados. Os testes substituem isto por uma versão falsa. */
export type Dados = {
  carregarPerfil: () => Promise<Resultado<PerfilResumo>>
  /** Envia uma sugestão ou um erro (fica guardada na base de dados; o dono da app lê-a no painel). */
  enviarSugestao: (sugestao: NovaSugestao) => Promise<Resultado<null>>
  /** As respostas do questionário que estão guardadas (para «Mudar o meu plano»); null se ainda não o fez. */
  carregarRespostas: () => Promise<Resultado<RespostasGuardadas | null>>
  /** null = ainda não há plano (a pessoa não fez o questionário). */
  carregarPlanoAtivo: () => Promise<Resultado<Plano | null>>
  guardarOnboarding: (respostas: RespostasOnboarding, plano: Plano) => Promise<Resultado<null>>

  /** Cria um exercício próprio e junta-o ao fim de um dia do plano. */
  adicionarExercicioProprio: (diaId: string, exercicio: NovoExercicioProprio) => Promise<Resultado<null>>
  /** Junta um exercício da biblioteca ao fim de um dia do plano. */
  adicionarExercicioDaBiblioteca: (diaId: string, exercicioKey: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  /** Muda séries, repetições (ou segundos) e descanso de um exercício do plano. Devolve se algo mudou. */
  atualizarExercicioDoPlano: (exercicioDoPlanoId: string, parametros: ParametrosExercicio) => Promise<Resultado<boolean>>
  /** Troca um exercício do plano por outro da biblioteca (fica no mesmo lugar do dia). */
  trocarExercicioDoPlano: (exercicioDoPlanoId: string, novaChave: string, parametros: ParametrosExercicio) => Promise<Resultado<null>>
  /** Reordena o dia: recebe TODOS os ids dos exercícios do dia pela ordem nova. */
  reordenarExerciciosDoDia: (diaId: string, idsPelaOrdemNova: readonly string[]) => Promise<Resultado<null>>
  /** Tira qualquer exercício do plano (pelo id da linha do plano). Devolve se algo foi removido. */
  removerExercicioDoPlano: (exercicioDoPlanoId: string) => Promise<Resultado<boolean>>

  /** Um resumo por treino registado (para o streak, a meta e o XP). */
  carregarTreinos: () => Promise<Resultado<TreinoRegistado[]>>
  /** Marca o treino de um dia (AAAA-MM-DD). Repetir não duplica. */
  marcarTreino: (data: string, nomeDia: string | null) => Promise<Resultado<null>>
  /** Desfaz o treino de um dia, se ainda não tiver séries. Devolve se algo foi desfeito. */
  desfazerTreino: (data: string) => Promise<Resultado<boolean>>
  registarSerie: (data: string, nomeDia: string | null, serie: SerieRegistada) => Promise<Resultado<null>>
  apagarSerie: (data: string, exercicioKey: string, numero: number) => Promise<Resultado<null>>
  carregarSeriesDoDia: (data: string) => Promise<Resultado<SerieRegistada[]>>
  /** A melhor série de cada treino, por exercício (do mais antigo para o mais recente). */
  carregarHistorico: (exercicioKeys: readonly string[]) => Promise<Resultado<PontoHistorico[]>>
  /** Todas as séries da última vez que cada exercício foi treinado antes de uma data (AAAA-MM-DD). Serve para sugerir a carga. */
  carregarUltimasSeries: (exercicioKeys: readonly string[], antesDe: string) => Promise<Resultado<SerieRegistada[]>>
  /** A melhor carga de cada exercício em cada treino (só séries com carga), de todos os exercícios. Serve para os recordes. */
  carregarHistoricoDeCargas: () => Promise<Resultado<PontoHistorico[]>>
  /** As segundas-feiras das semanas pausadas (da mais antiga para a mais recente). */
  carregarPausas: () => Promise<Resultado<string[]>>
  /** Todos os planos da pessoa (ativo e antigos): desde quando e quantos treinos por semana. Serve a meta de cada semana. */
  carregarMetasDoPlano: () => Promise<Resultado<MetaDoPlano[]>>
  /** Declara a semana em curso como pausa (máx. uma a cada 8 semanas; repetir não faz mal). */
  declararPausa: () => Promise<Resultado<null>>
  /** Cancela a pausa da semana em curso. Devolve se havia pausa. */
  cancelarPausa: () => Promise<Resultado<boolean>>
  /** As notas de um dia (AAAA-MM-DD). */
  carregarNotasDoDia: (data: string) => Promise<Resultado<NotaDeExercicio[]>>
  /** Guarda a nota de um exercício num dia. Texto vazio apaga a nota. */
  guardarNota: (data: string, exercicioKey: string, texto: string) => Promise<Resultado<null>>
  /** A nota mais recente de cada exercício, antes de uma data. */
  carregarUltimasNotas: (exercicioKeys: readonly string[], antesDe: string) => Promise<Resultado<UltimaNota[]>>
  /** Séries por grupo muscular nas últimas semanas (segunda a domingo). */
  carregarSeriesPorMusculo: (semanas: number) => Promise<Resultado<SeriesDoMusculo[]>>

  /** O objetivo e (se a pessoa os deu) os dados do corpo, para sugerir metas de nutrição. */
  carregarBaseDasMetas: () => Promise<Resultado<BaseDasMetas>>
  /** null = ainda não definiu metas. */
  carregarMetas: () => Promise<Resultado<MetasDiarias | null>>
  guardarMetas: (metas: MetasDiarias) => Promise<Resultado<null>>
  /** Os alimentos registados num dia (AAAA-MM-DD), pela ordem em que foram registados. */
  carregarComida: (data: string) => Promise<Resultado<AlimentoRegistado[]>>
  /** A comida registada desde `desde` (inclusive), da mais recente para a mais antiga (no máximo 200). Para os «Recentes». */
  carregarComidaRecente: (desde: string) => Promise<Resultado<AlimentoRegistado[]>>
  adicionarComida: (data: string, alimento: NovoAlimento) => Promise<Resultado<null>>
  /** Devolve se algo foi apagado. */
  apagarComida: (id: string) => Promise<Resultado<boolean>>

  /** null = ainda não escolheu (valem os valores por omissão). */
  carregarLembretes: () => Promise<Resultado<ConfigLembretes | null>>
  guardarLembretes: (config: ConfigLembretes) => Promise<Resultado<null>>
  /** O lembrete de ir dormir (desligado, às 23:00, se ainda não escolheu). */
  carregarDeitar: () => Promise<Resultado<ConfigDeitar>>
  guardarDeitar: (config: ConfigDeitar) => Promise<Resultado<null>>
  guardarSubscricao: (sub: SubscricaoPush) => Promise<Resultado<null>>
  /** Esquece um telemóvel (pelo endereço da subscrição). */
  removerSubscricao: (endpoint: string) => Promise<Resultado<null>>
  /** A chave pública que o browser precisa para subscrever notificações. */
  obterChavePush: () => Promise<Resultado<string>>
  /** Pede ao servidor uma notificação de teste para os telemóveis desta conta. */
  enviarNotificacaoDeTeste: () => Promise<Resultado<ResultadoDoTeste>>

  /** O teste grátis, o interruptor do pagamento e o consentimento das abas de bem-estar. */
  carregarAcesso: () => Promise<Resultado<Acesso>>
  /** Aceita guardar dados de sono, peso e humor. Repetir não faz mal. */
  darConsentimentoBemEstar: () => Promise<Resultado<null>>
  /** Retira o consentimento e APAGA sono, corpo e diário. */
  retirarBemEstar: () => Promise<Resultado<null>>
  /** Os registos mais recentes primeiro (até 60). */
  carregarSono: () => Promise<Resultado<RegistoSono[]>>
  /** Guarda (ou atualiza) o sono da manhã de um dia. */
  guardarSono: (data: string, sono: NovoSono) => Promise<Resultado<null>>
  carregarCorpo: () => Promise<Resultado<RegistoCorpo[]>>
  guardarCorpo: (data: string, corpo: NovoCorpo) => Promise<Resultado<null>>
  carregarDiario: () => Promise<Resultado<RegistoDiario[]>>
  guardarDiario: (data: string, diario: NovoDiario) => Promise<Resultado<null>>
  /** Apaga uma entrada (sempre permitido). Devolve se algo foi apagado. */
  apagarEntradaBemEstar: (tipo: TipoBemEstar, data: string) => Promise<Resultado<boolean>>


  /** O estado dos amigos: consentimento, código, amigos (com contagens) e pedidos. */
  carregarSocial: () => Promise<Resultado<EstadoSocial>>
  /** Aceita partilhar contagens de treinos com amigos (cria o código de amigo). Repetir não faz mal. */
  darConsentimentoSocial: () => Promise<Resultado<null>>
  /** Retira o consentimento e APAGA código, amizades e desafios criados. */
  retirarSocial: () => Promise<Resultado<null>>
  /** Muda o código de amigo (o antigo deixa de funcionar) e devolve o novo. */
  mudarCodigoDeAmigo: () => Promise<Resultado<string>>
  pedirAmizade: (codigo: string) => Promise<Resultado<RespostaAoPedido>>
  /** Devolve se havia um pedido para responder. */
  responderPedidoDeAmizade: (id: string, aceitar: boolean) => Promise<Resultado<boolean>>
  /** Deixa de ser amigo (ou cancela um pedido enviado). Devolve se algo foi apagado. */
  removerAmigo: (id: string) => Promise<Resultado<boolean>>
  carregarDesafios: () => Promise<Resultado<Desafio[]>>
  criarDesafio: (novo: NovoDesafio) => Promise<Resultado<null>>
  responderDesafio: (id: string, aceitar: boolean) => Promise<Resultado<boolean>>
  /** Quem criou apaga o desafio; os outros só saem. */
  sairDoDesafio: (id: string) => Promise<Resultado<boolean>>

  /** Todos os dados da pessoa, em texto JSON legível (direito de acesso e portabilidade). */
  exportarDados: () => Promise<Resultado<string>>
  /** Apaga idade, altura, peso, sexo e o consentimento; o resto da conta fica. */
  apagarDadosDoCorpo: () => Promise<Resultado<null>>
  /** Apaga a conta e tudo o que é dela. Irreversível. */
  apagarConta: () => Promise<Resultado<null>>

  /** Os identificadores das frases favoritas (as mais recentes primeiro). */
  carregarFavoritos: () => Promise<Resultado<string[]>>
  /** Guarda uma frase como favorita. Repetir não duplica. */
  guardarFavorito: (fraseId: string) => Promise<Resultado<null>>
  /** Tira uma frase das favoritas. */
  removerFavorito: (fraseId: string) => Promise<Resultado<null>>
}

export const DadosContext = createContext<Dados | null>(null)

export function useDados(): Dados {
  const valor = useContext(DadosContext)
  if (!valor) {
    throw new Error('useDados tem de ser usado dentro de <DadosContext.Provider>')
  }
  return valor
}
