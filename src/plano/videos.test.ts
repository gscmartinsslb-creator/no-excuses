import { describe, expect, it, vi } from 'vitest'
import { BIBLIOTECA } from './biblioteca'
import { extrairIdYoutube } from './exercicioProprio'
import type { ExercicioProprio } from './tipos'
import { enderecosDoVideo, videoDoExercicio } from './videos'

vi.mock('../data/videos.json', () => ({
  default: { 'supino-plano': { id: 'ZN7SuDQpNMk', titulo: 'Supino reto com barra', canal: 'Um canal' } },
}))

const proprios: Record<string, ExercicioProprio> = {
  'u:com': {
    nome: 'Remada no TRX',
    grupo: 'costas',
    tempo: false,
    videoUrl: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
  },
  'u:sem': { nome: 'Outro', grupo: 'core', tempo: false, videoUrl: null },
  'u:estranho': { nome: 'Estranho', grupo: 'core', tempo: false, videoUrl: 'https://evil.example.com/embed/dQw4w9WgXcQ' },
}

describe('videoDoExercicio', () => {
  it('devolve o vídeo escolhido para um exercício da biblioteca', () => {
    expect(videoDoExercicio('supino-plano')).toEqual({
      id: 'ZN7SuDQpNMk',
      titulo: 'Supino reto com barra',
      canal: 'Um canal',
    })
  })

  it('devolve null se o exercício da biblioteca não tem vídeo', () => {
    expect(videoDoExercicio('prancha')).toBeNull()
    expect(videoDoExercicio('chave-desconhecida')).toBeNull()
  })

  it('usa o link guardado no exercício próprio', () => {
    expect(videoDoExercicio('u:com', proprios)).toEqual({ id: 'dQw4w9WgXcQ' })
  })

  it('exercício próprio sem vídeo não herda nada da biblioteca', () => {
    expect(videoDoExercicio('u:sem', proprios)).toBeNull()
  })

  it('ignora um link guardado que não seja do YouTube', () => {
    expect(videoDoExercicio('u:estranho', proprios)).toBeNull()
  })

  it('não deixa quem chama alterar os dados da biblioteca', () => {
    const v = videoDoExercicio('supino-plano')
    if (v) v.id = 'xxxxxxxxxxx'
    expect(videoDoExercicio('supino-plano')?.id).toBe('ZN7SuDQpNMk')
  })
})

describe('enderecosDoVideo', () => {
  it('usa o domínio sem cookies para incorporar e o normal para abrir', () => {
    const e = enderecosDoVideo('dQw4w9WgXcQ')
    expect(e.incorporar).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/)
    expect(e.abrir).toBe('https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  })

  it('o endereço de incorporação é aceite pela mesma regra que a base de dados usa', () => {
    const { incorporar } = enderecosDoVideo('dQw4w9WgXcQ')
    expect(extrairIdYoutube(incorporar)).toBe('dQw4w9WgXcQ')
  })
})

describe('dados reais de src/data/videos.json', () => {
  // Estes testes correm contra o ficheiro verdadeiro (o mock acima só vale para os de cima).
  it('cada vídeo pertence a um exercício que existe e tem um identificador válido', async () => {
    vi.doUnmock('../data/videos.json')
    vi.resetModules()
    const real = (await import('../data/videos.json')).default as Record<
      string,
      { id: string; titulo: string; canal: string }
    >
    const chaves = new Set(BIBLIOTECA.map((e) => e.key))
    for (const [chave, v] of Object.entries(real)) {
      expect(chaves.has(chave), `exercício desconhecido: ${chave}`).toBe(true)
      expect(v.id, `identificador de ${chave}`).toMatch(/^[A-Za-z0-9_-]{11}$/)
      expect(v.titulo.trim(), `título de ${chave}`).not.toBe('')
      expect(v.canal.trim(), `canal de ${chave}`).not.toBe('')
    }
  })
})
