import { describe, expect, it } from 'vitest'
import { sugerirCarga } from './sugestao'
import type { SerieRegistada } from './tipos'

const serie = (numero: number, reps: number, pesoKg: number): SerieRegistada => ({
  exercicioKey: 'supino-plano',
  numero,
  reps,
  pesoKg,
})
const meta = { series: 3, repsMax: 10 }

describe('sugerirCarga', () => {
  it('sobe 2,5 kg num composto quando fez o máximo em todas as séries', () => {
    const r = sugerirCarga([serie(1, 10, 60), serie(2, 10, 60), serie(3, 10, 60)], meta, true, false)
    expect(r).toMatchObject({ tipo: 'subir', pesoKg: 62.5 })
    expect(r?.texto).toBe('Fizeste 10 repetições em todas as séries com 60 kg. Hoje tenta 62,5 kg.')
  })

  it('sobe só 1 kg num exercício de isolamento', () => {
    const r = sugerirCarga([serie(1, 10, 12), serie(2, 10, 12), serie(3, 10, 12)], meta, false, false)
    expect(r).toMatchObject({ tipo: 'subir', pesoKg: 13 })
  })

  it('se fez mais do que o máximo, também sobe', () => {
    const r = sugerirCarga([serie(1, 12, 40), serie(2, 11, 40), serie(3, 10, 40)], meta, true, false)
    expect(r?.tipo).toBe('subir')
  })

  it('se falhou o máximo numa série, mantém a carga', () => {
    const r = sugerirCarga([serie(1, 10, 60), serie(2, 10, 60), serie(3, 8, 60)], meta, true, false)
    expect(r).toMatchObject({ tipo: 'manter', pesoKg: 60 })
    expect(r?.texto).toBe('Mantém 60 kg e tenta chegar às 10 repetições em todas as séries.')
  })

  it('se fez menos séries do que as do plano, não sobe', () => {
    expect(sugerirCarga([serie(1, 10, 60), serie(2, 10, 60)], meta, true, false)?.tipo).toBe('manter')
  })

  it('nunca manda baixar a carga, mesmo que as repetições tenham sido poucas', () => {
    const r = sugerirCarga([serie(1, 3, 80), serie(2, 2, 80), serie(3, 2, 80)], meta, true, false)
    expect(r).toMatchObject({ tipo: 'manter', pesoKg: 80 })
  })

  it('usa a carga mais alta da sessão e só conta as séries feitas com ela', () => {
    // Aqueceu com 40, fez 3 séries a 60: sobe. O aquecimento não conta.
    const r = sugerirCarga([serie(1, 10, 40), serie(2, 10, 60), serie(3, 10, 60), serie(4, 10, 60)], meta, true, false)
    expect(r).toMatchObject({ tipo: 'subir', pesoKg: 62.5 })
    // Só 2 séries a 60 (a outra foi mais leve): mantém.
    const r2 = sugerirCarga([serie(1, 10, 60), serie(2, 10, 60), serie(3, 10, 50)], meta, true, false)
    expect(r2).toMatchObject({ tipo: 'manter', pesoKg: 60 })
  })

  it('cargas com decimais ficam bem escritas', () => {
    const r = sugerirCarga([serie(1, 10, 22.5), serie(2, 10, 22.5), serie(3, 10, 22.5)], meta, true, false)
    expect(r?.texto).toContain('22,5 kg')
    expect(r?.pesoKg).toBe(25)
  })

  it('sem carga (peso do corpo), em segundos ou sem registos não sugere nada', () => {
    expect(sugerirCarga([serie(1, 15, 0), serie(2, 15, 0), serie(3, 15, 0)], meta, false, false)).toBeNull()
    expect(sugerirCarga([serie(1, 40, 20)], meta, false, true)).toBeNull()
    expect(sugerirCarga([], meta, true, false)).toBeNull()
  })
})
