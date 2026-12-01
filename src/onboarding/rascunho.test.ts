import { describe, expect, it } from 'vitest'
import {
  comDiaAlternado,
  comDiasPorSemana,
  completar,
  lerNumero,
  primeiroPassoIncompleto,
  rascunhoVazio,
  validarCorpo,
  validarPasso,
  type Rascunho,
} from './rascunho'

function completo(): Rascunho {
  return {
    ...comDiasPorSemana(rascunhoVazio(), 2),
    objetivo: 'musculo',
    nivel: 'intermedio',
    equipamento: 'ginasio',
    duracaoMin: 60,
    corpo: { saltar: true, idade: '', altura: '', peso: '', sexo: null, consentimento: false },
  }
}

describe('lerNumero', () => {
  it('aceita inteiros, decimais com ponto e com vírgula', () => {
    expect(lerNumero('30')).toBe(30)
    expect(lerNumero('80.5')).toBe(80.5)
    expect(lerNumero('80,5')).toBe(80.5)
    expect(lerNumero('  70 ')).toBe(70)
  })

  it('recusa tudo o que não seja um número simples', () => {
    for (const mau of ['', 'abc', '1e3', '-5', '12abc', '8,5,2', '1 000', '0x10', '+5', '.5']) {
      expect(Number.isNaN(lerNumero(mau)), `"${mau}"`).toBe(true)
    }
  })
})

describe('dias da semana', () => {
  it('escolher o número de treinos sugere os dias mais comuns', () => {
    expect(comDiasPorSemana(rascunhoVazio(), 2).diasSemana).toEqual([2, 4])
    expect(comDiasPorSemana(rascunhoVazio(), 3).diasSemana).toEqual([1, 3, 5])
  })

  it('mudar o número de treinos repõe os dias sugeridos', () => {
    let r = comDiasPorSemana(rascunhoVazio(), 2)
    r = comDiaAlternado(r, 6)
    r = comDiasPorSemana(r, 3)
    expect(r.diasSemana).toEqual([1, 3, 5])
  })

  it('marcar e desmarcar um dia mantém a lista ordenada e sem repetições', () => {
    let r: Rascunho = { ...rascunhoVazio(), diasPorSemana: 3, diasSemana: [3] }
    r = comDiaAlternado(r, 1)
    r = comDiaAlternado(r, 5)
    expect(r.diasSemana).toEqual([1, 3, 5])
    r = comDiaAlternado(r, 3)
    expect(r.diasSemana).toEqual([1, 5])
    r = comDiaAlternado(r, 1)
    r = comDiaAlternado(r, 1)
    expect(r.diasSemana).toEqual([1, 5])
  })

  it('o passo dos dias só fica válido com o número exato de dias', () => {
    const base = comDiasPorSemana(rascunhoVazio(), 3)
    expect(validarPasso('dias', base)).toBeNull()
    expect(validarPasso('dias', comDiaAlternado(base, 1))).toMatch(/exatamente 3 dias.*escolheste 2/)
    expect(validarPasso('dias', comDiaAlternado(comDiaAlternado(base, 2), 4))).toMatch(/escolheste 5/)
    expect(validarPasso('dias', rascunhoVazio())).toMatch(/quantos treinos/)
  })
})

describe('validarPasso', () => {
  it('cada passo de escolha exige uma resposta', () => {
    const vazio = rascunhoVazio()
    expect(validarPasso('objetivo', vazio)).not.toBeNull()
    expect(validarPasso('nivel', vazio)).not.toBeNull()
    expect(validarPasso('equipamento', vazio)).not.toBeNull()
    expect(validarPasso('duracao', vazio)).not.toBeNull()
    expect(validarPasso('objetivo', { ...vazio, objetivo: 'forca' })).toBeNull()
    expect(validarPasso('nivel', { ...vazio, nivel: 'iniciante' })).toBeNull()
    expect(validarPasso('equipamento', { ...vazio, equipamento: 'casa' })).toBeNull()
    expect(validarPasso('duracao', { ...vazio, duracaoMin: 45 })).toBeNull()
  })

  it('a revisão não tem validação própria', () => {
    expect(validarPasso('revisao', rascunhoVazio())).toBeNull()
  })
})

describe('validarCorpo', () => {
  const valido = { saltar: false, idade: '30', altura: '180', peso: '80,5', sexo: 'masculino' as const, consentimento: true }

  it('aceita dados corretos', () => {
    expect(validarCorpo(valido)).toEqual({})
  })

  it('saltar o passo dispensa tudo', () => {
    expect(validarCorpo({ ...valido, saltar: true, idade: '', consentimento: false, sexo: null })).toEqual({})
  })

  it('exige todos os campos e o consentimento', () => {
    const erros = validarCorpo({ saltar: false, idade: '', altura: '', peso: '', sexo: null, consentimento: false })
    expect(Object.keys(erros).sort()).toEqual(['altura', 'consentimento', 'idade', 'peso', 'sexo'])
  })

  it('verifica os limites de idade, altura e peso', () => {
    expect(validarCorpo({ ...valido, idade: '15' }).idade).toBeDefined()
    expect(validarCorpo({ ...valido, idade: '16' }).idade).toBeUndefined()
    expect(validarCorpo({ ...valido, idade: '100' }).idade).toBeUndefined()
    expect(validarCorpo({ ...valido, idade: '101' }).idade).toBeDefined()
    expect(validarCorpo({ ...valido, idade: '30,5' }).idade).toBeDefined()
    expect(validarCorpo({ ...valido, altura: '119' }).altura).toBeDefined()
    expect(validarCorpo({ ...valido, altura: '120' }).altura).toBeUndefined()
    expect(validarCorpo({ ...valido, altura: '230' }).altura).toBeUndefined()
    expect(validarCorpo({ ...valido, altura: '231' }).altura).toBeDefined()
    expect(validarCorpo({ ...valido, peso: '29,9' }).peso).toBeDefined()
    expect(validarCorpo({ ...valido, peso: '30' }).peso).toBeUndefined()
    expect(validarCorpo({ ...valido, peso: '300' }).peso).toBeUndefined()
    expect(validarCorpo({ ...valido, peso: '300,1' }).peso).toBeDefined()
  })

  it('o consentimento é obrigatório mesmo com tudo preenchido', () => {
    expect(validarCorpo({ ...valido, consentimento: false }).consentimento).toBeDefined()
  })

  it('o passo do corpo só avança com dados válidos ou saltado', () => {
    const base = completo()
    expect(validarPasso('corpo', base)).toBeNull() // saltado
    expect(validarPasso('corpo', { ...base, corpo: { ...valido, idade: '' } })).toMatch(/Preenche/)
    expect(validarPasso('corpo', { ...base, corpo: valido })).toBeNull()
  })
})

describe('completar', () => {
  it('converte um rascunho completo, sem dados do corpo se foi saltado', () => {
    const r = completar(completo())
    expect(r).toEqual({
      objetivo: 'musculo',
      nivel: 'intermedio',
      diasPorSemana: 2,
      diasSemana: [2, 4],
      equipamento: 'ginasio',
      duracaoMin: 60,
      corpo: null,
    })
  })

  it('converte os números do corpo (vírgula decimal, uma casa)', () => {
    const r = completar({
      ...completo(),
      corpo: { saltar: false, idade: '30', altura: '180', peso: '80,55', sexo: 'masculino', consentimento: true },
    })
    expect(r.corpo).toEqual({ idade: 30, alturaCm: 180, pesoKg: 80.6, sexo: 'masculino' })
  })

  it('ordena os dias da semana', () => {
    const r = completar({ ...completo(), diasSemana: [4, 2] })
    expect(r.diasSemana).toEqual([2, 4])
  })

  it('recusa um questionário incompleto, indicando o passo', () => {
    expect(() => completar(rascunhoVazio())).toThrow(/objetivo/)
    expect(() => completar({ ...completo(), duracaoMin: null })).toThrow(/duracao/)
  })

  it('primeiroPassoIncompleto encontra o primeiro passo por resolver', () => {
    expect(primeiroPassoIncompleto(rascunhoVazio())).toBe('objetivo')
    expect(primeiroPassoIncompleto({ ...completo(), nivel: null })).toBe('nivel')
    expect(primeiroPassoIncompleto(completo())).toBeNull()
  })
})
