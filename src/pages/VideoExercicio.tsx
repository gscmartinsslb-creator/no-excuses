import { ExternalLink, Play } from 'lucide-react'
import { useState } from 'react'
import { enderecosDoVideo, type VideoExercicio as Video } from '../plano/videos'

/**
 * Vídeo explicativo de um exercício. Por privacidade, o YouTube só é carregado quando a pessoa toca
 * em "Ver vídeo": até lá, nenhum pedido sai para fora e nenhum cookie é colocado.
 */
export function VideoExercicio({ video, nomeDoExercicio }: { video: Video; nomeDoExercicio: string }) {
  const [aCarregar, setACarregar] = useState(false)
  const enderecos = enderecosDoVideo(video.id)

  if (!aCarregar) {
    return (
      <button type="button" className="btn btn--video" onClick={() => setACarregar(true)}>
        <Play size={18} aria-hidden="true" />
        Ver vídeo
      </button>
    )
  }

  return (
    <div className="video-caixa">
      <div className="video-ecra">
        <iframe
          src={enderecos.incorporar}
          title={`Vídeo: ${nomeDoExercicio}`}
          allow="encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
      <p className="muted video-nota">
        Vídeo do YouTube{video.canal ? ` · ${video.canal}` : ''}.{' '}
        <a href={enderecos.abrir} target="_blank" rel="noopener noreferrer">
          Abrir no YouTube <ExternalLink size={14} aria-hidden="true" />
        </a>
      </p>
    </div>
  )
}
