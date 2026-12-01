import { describe, expect, it } from 'vitest'
import {
  camposIniciais,
  enderecoDeIncorporacao,
  extrairIdYoutube,
  NOMES_DOS_GRUPOS,
  validarExercicioProprio,
  type CamposExercicioProprio,
} from './exercicioProprio'
import { GRUPOS } from './tipos'

const ID = 'dQw4w9WgXcQ'

describe('extrairIdYoutube', () => {
  it('lê os formatos de link mais comuns', () => {
    const links = [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&t=42s`,
      `https://www.youtube.com/watch?feature=share&v=${ID}`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube-nocookie.com/embed/${ID}`,
      `https://www.youtube.com/live/${ID}?feature=share`,
      `http://www.youtube.com/watch?v=${ID}`,
      `youtu.be/${ID}`,
      `www.youtube.com/watch?v=${ID}`,
      `  https://youtu.be/${ID}  `,
      `HTTPS://WWW.YOUTUBE.COM/watch?v=${ID}`,
    ]
    for (const link of links) expect(extrairIdYoutube(link), link).toBe(ID)
  })

  it('recusa outros sites, mesmo que pareçam o YouTube', () => {
    const maus = [
      `https://evil.example.com/watch?v=${ID}`,
      `https://youtube.com.evil.example.com/watch?v=${ID}`,
      `https://evil.example.com/youtube.com/watch?v=${ID}`,
      `https://notyoutube.com/watch?v=${ID}`,
      `https://youtube.com@evil.example.com/watch?v=${ID}`,
      `https://user:pass@www.youtube.com/watch?v=${ID}`,
      `https://vimeo.com/${ID}`,
      `https://www.youtu.be.evil.com/${ID}`,
    ]
    for (const link of maus) expect(extrairIdYoutube(link), link).toBeNull()
  })

  it('recusa protocolos perigosos', () => {
    for (const link of [`javascript:alert(1)//youtube.com/watch?v=${ID}`, `ftp://youtube.com/watch?v=${ID}`, `data:text/html,youtu.be/${ID}`]) {
      expect(extrairIdYoutube(link), link).toBeNull()
    }
  })

  it('recusa links sem vídeo ou com identificador inválido', () => {
    const maus = [
      'https://www.youtube.com/',
      'https://www.youtube.com/watch',
      'https://www.youtube.com/watch?v=',
      'https://www.youtube.com/watch?v=curto',
      `https://www.youtube.com/watch?v=${ID}extra`,
      'https://www.youtube.com/watch?v=<script>alert(1)</script>',
      'https://www.youtube.com/channel/UCxxxxxxxxxxxxxxxxxxxxxx',
      'https://www.youtube.com/playlist?list=PLxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx',
      'https://youtu.be/',
      'https://www.youtube.com/embed/',
    ]
    for (const link of maus) expect(extrairIdYoutube(link), link).toBeNull()
  })

  it('recusa texto vazio e lixo', () => {
    for (const lixo of ['', '   ', 'não é um link', '%%%', 'http://', ID]) {
      expect(extrairIdYoutube(lixo), lixo).toBeNull()
    }
  })
})

describe('enderecoDeIncorporacao', () => {
  it('usa o endereço sem cookies e é aceite pela regra da base de dados', () => {
    const url = enderecoDeIncorporacao(ID)
    expect(url).toBe(`https://www.youtube-nocookie.com/embed/${ID}`)
    expect(url).toMatch(/^https:\/\/(www\.)?youtube(-nocookie)?\.com\/embed\/[A-Za-z0-9_-]{11}$/)
  })
})

function campos(parcial: Partial<CamposExercicioProprio> = {}): CamposExercicioProprio {
  return { ...camposIniciais(), nome: 'Remada no TRX', grupo: 'costas', ...parcial }
}

describe('NOMES_DOS_GRUPOS', () => {
  it('tem um nome em português para cada grupo muscular', () => {
    for (const g of GRUPOS) expect(NOMES_DOS_GRUPOS[g].length, g).toBeGreaterThan(2)
  })
})

describe('validarExercicioProprio', () => {
  it('aceita um exercício normal e converte tudo', () => {
    const r = validarExercicioProprio(campos())
    expect(r).toEqual({
      ok: true,
      valor: {
        nome: 'Remada no TRX',
        grupo: 'costas',
        tempo: false,
        videoUrl: null,
        series: 3,
        repsMin: 8,
        repsMax: 12,
        descansoSeg: 60,
      },
    })
  })

  it('limpa espaços no nome', () => {
    const r = validarExercicioProprio(campos({ nome: '   Remada    no   TRX  ' }))
    expect(r.ok && r.valor.nome).toBe('Remada no TRX')
  })

  it('converte o link do YouTube para o formato de incorporação', () => {
    const r = validarExercicioProprio(campos({ video: `https://youtu.be/${ID}?si=x` }))
    expect(r.ok && r.valor.videoUrl).toBe(`https://www.youtube-nocookie.com/embed/${ID}`)
  })

  it('o vídeo é opcional', () => {
    const r = validarExercicioProprio(campos({ video: '   ' }))
    expect(r.ok && r.valor.videoUrl).toBeNull()
  })

  it('aceita exercícios medidos em segundos', () => {
    const r = validarExercicioProprio(campos({ tempo: true, repsMin: '30', repsMax: '45' }))
    expect(r.ok && r.valor.tempo).toBe(true)
  })

  it('exige nome, com 2 a 60 caracteres', () => {
    const erro = (nome: string) => {
      const r = validarExercicioProprio(campos({ nome }))
      return r.ok ? null : r.erros.nome
    }
    expect(erro('')).toBeTruthy()
    expect(erro('   ')).toBeTruthy()
    expect(erro('a')).toBeTruthy()
    expect(erro('ab')).toBeNull()
    expect(erro('a'.repeat(60))).toBeNull()
    expect(erro('a'.repeat(61))).toBeTruthy()
  })

  it('exige um grupo muscular válido', () => {
    const r = validarExercicioProprio(campos({ grupo: '' }))
    expect(!r.ok && r.erros.grupo).toBe('Escolhe o grupo muscular.')
    const invalido = validarExercicioProprio(campos({ grupo: 'dedos' as never }))
    expect(!invalido.ok && invalido.erros.grupo).toBeTruthy()
  })

  it('verifica os limites das séries (1 a 10)', () => {
    const erro = (series: string) => {
      const r = validarExercicioProprio(campos({ series }))
      return r.ok ? null : r.erros.series
    }
    for (const mau of ['', '0', '11', '2,5', 'três', '-1']) expect(erro(mau), mau).toBeTruthy()
    expect(erro('1')).toBeNull()
    expect(erro('10')).toBeNull()
  })

  it('verifica as repetições (1 a 200) e que o mínimo não passa o máximo', () => {
    const erros = (repsMin: string, repsMax: string) => {
      const r = validarExercicioProprio(campos({ repsMin, repsMax }))
      return r.ok ? {} : r.erros
    }
    expect(erros('0', '12').repsMin).toBeTruthy()
    expect(erros('8', '201').repsMax).toBeTruthy()
    expect(erros('12', '8').repsMax).toMatch(/igual ou maior/)
    expect(erros('8', '8')).toEqual({})
    expect(erros('1', '200')).toEqual({})
  })

  it('fala em segundos quando o exercício é medido em tempo', () => {
    const r = validarExercicioProprio(campos({ tempo: true, repsMin: '0' }))
    expect(!r.ok && r.erros.repsMin).toMatch(/segundos/)
  })

  it('verifica o descanso (0 a 600 segundos)', () => {
    const erro = (descanso: string) => {
      const r = validarExercicioProprio(campos({ descanso }))
      return r.ok ? null : r.erros.descanso
    }
    expect(erro('0')).toBeNull()
    expect(erro('600')).toBeNull()
    for (const mau of ['', '601', '-5', '1,5', 'muito']) expect(erro(mau), mau).toBeTruthy()
  })

  it('recusa vídeos que não sejam do YouTube', () => {
    const r = validarExercicioProprio(campos({ video: 'https://evil.example.com/video' }))
    expect(!r.ok && r.erros.video).toMatch(/YouTube/)
  })

  it('junta todos os erros de uma só vez', () => {
    const r = validarExercicioProprio({ nome: '', grupo: '', tempo: false, series: '', repsMin: '', repsMax: '', descanso: '', video: 'x' })
    expect(!r.ok && Object.keys(r.erros).sort()).toEqual(['descanso', 'grupo', 'nome', 'repsMax', 'repsMin', 'series', 'video'])
  })

  it('os valores por defeito, só com nome e grupo, são válidos', () => {
    expect(validarExercicioProprio({ ...camposIniciais(), nome: 'Teste', grupo: 'core' }).ok).toBe(true)
  })
})
