/** O que o leitor precisa da câmara e do detetor de códigos (os testes trocam isto por uma versão falsa). */
export type SuporteDeCamara = {
  abrirCamara: () => Promise<MediaStream>
  /** Devolve os códigos de barras que vê no vídeo neste momento. */
  detetar: (video: HTMLVideoElement) => Promise<string[]>
}

type DetetorDoBrowser = { detect: (fonte: HTMLVideoElement) => Promise<Array<{ rawValue?: unknown }>> }
type ConstrutorDeDetetor = new (opcoes: { formats: string[] }) => DetetorDoBrowser

/**
 * Usa o detetor de códigos de barras que já vem no Chrome do Android (sem instalar nada, sem enviar imagens
 * para lado nenhum: a leitura é feita no próprio telemóvel). Devolve null onde não existe (ex.: Chrome no Windows).
 */
export function suporteDoBrowser(): SuporteDeCamara | null {
  if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) return null
  const Construtor = (window as unknown as { BarcodeDetector?: ConstrutorDeDetetor }).BarcodeDetector
  if (!Construtor) return null

  let detetor: DetetorDoBrowser
  try {
    detetor = new Construtor({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
  } catch {
    return null
  }
  return {
    abrirCamara: () => navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }),
    detetar: async (video) => (await detetor.detect(video)).map((d) => d.rawValue).filter((v): v is string => typeof v === 'string'),
  }
}

/** Um código de barras de produto: só números, entre 8 e 14. */
export const CODIGO_VALIDO = /^\d{8,14}$/
