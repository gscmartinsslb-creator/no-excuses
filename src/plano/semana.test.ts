import { describe, expect, it } from 'vitest'
import { DIAS } from '../lib/dias'
import { diaDeIso, isoDoDia, nomeCurtoDoDia, proximoTreino, treinoDoDia } from './semana'
import type { Plano } from './tipos'

const plano: Plano = {
  diasPorSemana: 2,
  dias: [
    { posicao: 1, diaSemana: 2, nome: 'A', foco: 'fa', exercicios: [] },
    { posicao: 2, diaSemana: 4, nome: 'B', foco: 'fb', exercicios: [] },
  ],
}

describe('isoDoDia e diaDeIso', () => {
  it('são inversas uma da outra para todos os dias', () => {
    for (const dia of DIAS) expect(diaDeIso(isoDoDia(dia))).toBe(dia)
  })

  it('segunda é 1 e domingo é 7', () => {
    expect(isoDoDia('segunda')).toBe(1)
    expect(isoDoDia('domingo')).toBe(7)
  })

  it('recusa números fora de 1 a 7', () => {
    expect(() => diaDeIso(0)).toThrow()
    expect(() => diaDeIso(8)).toThrow()
  })
})

describe('treinoDoDia', () => {
  it('encontra o treino nos dias do plano e nenhum nos outros', () => {
    expect(treinoDoDia(plano, 'terça')?.nome).toBe('A')
    expect(treinoDoDia(plano, 'quinta')?.nome).toBe('B')
    expect(treinoDoDia(plano, 'segunda')).toBeUndefined()
    expect(treinoDoDia(plano, 'domingo')).toBeUndefined()
  })
})

describe('proximoTreino', () => {
  it('num dia de descanso, aponta para o próximo treino', () => {
    expect(proximoTreino(plano, 'quarta')?.dia).toBe('quinta')
    expect(proximoTreino(plano, 'segunda')?.dia).toBe('terça')
  })

  it('depois do último treino da semana, volta ao primeiro', () => {
    expect(proximoTreino(plano, 'quinta')?.dia).toBe('terça')
    expect(proximoTreino(plano, 'sábado')?.dia).toBe('terça')
  })

  it('num dia de treino aponta para o seguinte, não para o próprio dia', () => {
    expect(proximoTreino(plano, 'terça')?.dia).toBe('quinta')
  })

  it('devolve null se o plano não tiver nenhum treino', () => {
    expect(proximoTreino({ diasPorSemana: 2, dias: [] }, 'terça')).toBeNull()
  })
})

describe('nomeCurtoDoDia', () => {
  it('abrevia os dias e protege contra valores inválidos', () => {
    expect(nomeCurtoDoDia(1)).toBe('seg')
    expect(nomeCurtoDoDia(7)).toBe('dom')
    expect(nomeCurtoDoDia(9)).toBe('?')
  })
})
