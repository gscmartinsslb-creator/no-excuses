import dados from '../data/videos.json'
import { enderecoDeIncorporacao, extrairIdYoutube } from './exercicioProprio'
import type { ExercicioProprio } from './tipos'

/** Um vídeo de YouTube escolhido para explicar um exercício. */
export type VideoExercicio = {
  id: string
  /** Só nos vídeos da biblioteca: ajuda a saber de onde veio e a validar a lista. */
  titulo?: string
  canal?: string
}

type EntradaDeVideo = { id: string; titulo: string; canal: string }

/** Os vídeos da biblioteca, escolhidos e verificados por nós (src/data/videos.json). */
export const VIDEOS_DA_BIBLIOTECA: Readonly<Record<string, EntradaDeVideo>> = dados

/**
 * O vídeo de um exercício: o da biblioteca, ou o link que a pessoa pôs no seu exercício próprio.
 * Devolve null quando não há vídeo (ou quando o link guardado não é de YouTube).
 */
export function videoDoExercicio(
  chave: string,
  proprios?: Readonly<Record<string, ExercicioProprio>>,
): VideoExercicio | null {
  const proprio = proprios?.[chave]
  if (proprio) {
    const id = proprio.videoUrl ? extrairIdYoutube(proprio.videoUrl) : null
    return id ? { id } : null
  }
  const daBiblioteca = VIDEOS_DA_BIBLIOTECA[chave]
  return daBiblioteca ? { ...daBiblioteca } : null
}

/** Endereço de incorporação (sem cookies até carregares em play) e o endereço normal para abrir no YouTube. */
export function enderecosDoVideo(id: string): { incorporar: string; abrir: string } {
  return {
    incorporar: `${enderecoDeIncorporacao(id)}?rel=0&playsinline=1`,
    abrir: `https://www.youtube.com/watch?v=${id}`,
  }
}
