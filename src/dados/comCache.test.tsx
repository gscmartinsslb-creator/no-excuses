import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../auth/contexto'
import { ERRO_SEM_LIGACAO } from '../auth/erros'
import { AvisoSemLigacao } from '../components/AvisoSemLigacao'
import { authFalso } from '../test/authFalso'
import { dadosFalsos } from '../test/dadosFalsos'
import { comCache, limparCache, type Armazem } from './comCache'
import type { Dados } from './contexto'
import { DadosComCache } from './DadosComCache'
import { DadosContext } from './contexto'

/** Um armazém em memória, como o localStorage. */
function armazemFalso(inicial: Record<string, string> = {}): Armazem & { dados: Map<string, string> } {
  const dados = new Map(Object.entries(inicial))
  return {
    dados,
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
    removeItem: (k) => void dados.delete(k),
    key: (i) => [...dados.keys()][i] ?? null,
    get length() {
      return dados.size
    },
  }
}

const SEM_REDE = { ok: false as const, erro: ERRO_SEM_LIGACAO }
const treino = { data: '2026-12-01', planoDia: 'Empurrar', exercicios: 2, series: 6 }

function montar(parcial: Partial<Dados> = {}, armazem = armazemFalso(), utilizador = 'ana@exemplo.pt') {
  const base = dadosFalsos(parcial, { treinos: [treino] })
  const aoMudarLigacao = vi.fn()
  return { base, armazem, aoMudarLigacao, dados: comCache(base, { armazem, utilizador, aoMudarLigacao }) }
}

describe('comCache: leituras', () => {
  it('com internet devolve o que o servidor diz e guarda uma cópia', async () => {
    const { dados, armazem, aoMudarLigacao } = montar()
    expect(await dados.carregarTreinos()).toEqual({ ok: true, valor: [treino] })
    expect(armazem.dados.size).toBe(1)
    expect(aoMudarLigacao).toHaveBeenLastCalledWith(false)
  })

  it('sem internet usa a última cópia guardada e avisa', async () => {
    const armazem = armazemFalso()
    await montar({}, armazem).dados.carregarTreinos() // 1.ª vez: com internet
    const { dados, aoMudarLigacao } = montar({ carregarTreinos: async () => SEM_REDE }, armazem)
    expect(await dados.carregarTreinos()).toEqual({ ok: true, valor: [treino] })
    expect(aoMudarLigacao).toHaveBeenLastCalledWith(true)
  })

  it('se o telemóvel já sabe que está sem rede, usa a cópia logo, sem esperar pelo servidor', async () => {
    const armazem = armazemFalso()
    await montar({}, armazem).dados.carregarTreinos()
    const leitura = vi.fn(async () => ({ ok: true as const, valor: [] }))
    const sem = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      const { dados, aoMudarLigacao } = montar({ carregarTreinos: leitura }, armazem)
      expect(await dados.carregarTreinos()).toEqual({ ok: true, valor: [treino] })
      expect(leitura).not.toHaveBeenCalled()
      expect(aoMudarLigacao).toHaveBeenLastCalledWith(true)
    } finally {
      sem.mockRestore()
    }
  })

  it('sem rede mas sem cópia, ainda tenta o servidor (talvez o aviso de rede esteja errado)', async () => {
    const leitura = vi.fn(async () => ({ ok: true as const, valor: [treino] }))
    const sem = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    try {
      const { dados } = montar({ carregarTreinos: leitura })
      expect(await dados.carregarTreinos()).toEqual({ ok: true, valor: [treino] })
      expect(leitura).toHaveBeenCalledTimes(1)
    } finally {
      sem.mockRestore()
    }
  })

  it('sem internet e sem cópia, o erro aparece como sempre', async () => {
    const { dados } = montar({ carregarTreinos: async () => SEM_REDE })
    expect(await dados.carregarTreinos()).toEqual(SEM_REDE)
  })

  it('outros erros (servidor, permissões) NUNCA usam a cópia: não se mostram dados antigos por engano', async () => {
    const armazem = armazemFalso()
    await montar({}, armazem).dados.carregarTreinos()
    const { dados, aoMudarLigacao } = montar({ carregarTreinos: async () => ({ ok: false, erro: 'Algo correu mal.' }) }, armazem)
    expect(await dados.carregarTreinos()).toEqual({ ok: false, erro: 'Algo correu mal.' })
    expect(aoMudarLigacao).not.toHaveBeenCalled()
  })

  it('cada pergunta tem a sua cópia: dias e exercícios diferentes não se misturam', async () => {
    const armazem = armazemFalso()
    const { dados } = montar({}, armazem)
    await dados.carregarSeriesDoDia('2026-12-01')
    await dados.carregarSeriesDoDia('2026-12-02')
    await dados.carregarHistorico(['supino-plano'])
    await dados.carregarHistorico(['prancha'])
    expect(armazem.dados.size).toBe(4)
  })

  it('cada pessoa tem a sua cópia: outra conta no mesmo telemóvel não vê os dados da primeira', async () => {
    const armazem = armazemFalso()
    await montar({}, armazem, 'ana@exemplo.pt').dados.carregarTreinos()
    const { dados } = montar({ carregarTreinos: async () => SEM_REDE }, armazem, 'rui@exemplo.pt')
    expect(await dados.carregarTreinos()).toEqual(SEM_REDE)
  })

  it('uma cópia estragada é ignorada (não rebenta)', async () => {
    const armazem = armazemFalso()
    const { dados } = montar({ carregarTreinos: async () => SEM_REDE }, armazem)
    armazem.setItem('ne-cache-v1:ana@exemplo.pt:treinos:[]', '{isto não é json')
    expect(await dados.carregarTreinos()).toEqual(SEM_REDE)
    armazem.setItem('ne-cache-v1:ana@exemplo.pt:treinos:[]', '"sem valor"')
    expect(await dados.carregarTreinos()).toEqual(SEM_REDE)
  })

  it('se o armazém estiver cheio ou bloqueado, a app funciona na mesma', async () => {
    const armazem = armazemFalso()
    armazem.setItem = () => {
      throw new DOMException('cheio', 'QuotaExceededError')
    }
    const { dados } = montar({}, armazem)
    expect(await dados.carregarTreinos()).toEqual({ ok: true, valor: [treino] })
  })

  it('as ESCRITAS nunca usam cópia: sem internet falham como sempre', async () => {
    const { dados } = montar({ marcarTreino: async () => SEM_REDE, registarSerie: async () => SEM_REDE })
    expect(await dados.marcarTreino('2026-12-01', null)).toEqual(SEM_REDE)
    expect(await dados.registarSerie('2026-12-01', null, { exercicioKey: 'x', numero: 1, reps: 1, pesoKg: 1 })).toEqual(SEM_REDE)
  })

  it('limparCache apaga só o que é da cache (o resto do armazém fica)', async () => {
    const armazem = armazemFalso({ 'sb-xyz-auth-token': 'sessao', outra: '1' })
    await montar({}, armazem).dados.carregarTreinos()
    limparCache(armazem)
    expect([...armazem.dados.keys()].sort()).toEqual(['outra', 'sb-xyz-auth-token'])
  })
})

describe('DadosComCache e o aviso', () => {
  function abrir(base: Dados, armazem: Armazem, auth = authFalso()) {
    return render(
      <AuthContext.Provider value={auth}>
        <DadosComCache base={base} armazem={armazem}>
          <AvisoSemLigacao />
          <Leitor />
        </DadosComCache>
      </AuthContext.Provider>,
    )
  }

  // Um ecrã mínimo que lê os treinos pelos dados do contexto.
  function Leitor() {
    return (
      <DadosContext.Consumer>
        {(dados) => <button onClick={() => void dados?.carregarTreinos()}>ler</button>}
      </DadosContext.Consumer>
    )
  }

  it('sem ligação mostra o aviso; quando volta a ligação e se lê da internet, o aviso desaparece', async () => {
    const armazem = armazemFalso()
    const user = userEvent.setup()
    let rede = true
    const base = dadosFalsos({ carregarTreinos: async () => (rede ? { ok: true, valor: [treino] } : SEM_REDE) })
    abrir(base, armazem)

    await user.click(screen.getByRole('button', { name: 'ler' }))
    expect(screen.queryByRole('status')).not.toBeInTheDocument()

    rede = false
    await user.click(screen.getByRole('button', { name: 'ler' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sem ligação: estás a ver os últimos dados guardados')

    rede = true
    await user.click(screen.getByRole('button', { name: 'ler' }))
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('ao terminar a sessão a cache é apagada', async () => {
    const armazem = armazemFalso({ 'ne-cache-v1:ana@exemplo.pt:treinos:[]': '{"valor":[]}', 'sb-x-auth-token': 'sessao' })
    abrir(dadosFalsos(), armazem, authFalso({ estado: { tipo: 'sem-sessao' } }))
    await waitFor(() => expect([...armazem.dados.keys()]).toEqual(['sb-x-auth-token']))
  })

  it('enquanto a sessão está a carregar, a cache não é apagada', () => {
    const armazem = armazemFalso({ 'ne-cache-v1:ana@exemplo.pt:treinos:[]': '{"valor":[]}' })
    abrir(dadosFalsos(), armazem, authFalso({ estado: { tipo: 'a-carregar' } }))
    expect(armazem.dados.size).toBe(1)
  })

  it('o botão "Atualizar" volta a carregar a página', async () => {
    const recarregar = vi.fn()
    const original = window.location
    Object.defineProperty(window, 'location', { configurable: true, value: { ...original, reload: recarregar } })
    try {
      const user = userEvent.setup()
      const armazem = armazemFalso()
      let rede = true
      const base = dadosFalsos({ carregarTreinos: async () => (rede ? { ok: true, valor: [] } : SEM_REDE) })
      abrir(base, armazem)
      await user.click(screen.getByRole('button', { name: 'ler' }))
      rede = false
      await user.click(screen.getByRole('button', { name: 'ler' }))
      await user.click(await screen.findByRole('button', { name: 'Atualizar' }))
      expect(recarregar).toHaveBeenCalledTimes(1)
    } finally {
      Object.defineProperty(window, 'location', { configurable: true, value: original })
    }
  })

  it('sem aviso fora do DadosComCache (por exemplo, nos testes dos outros ecrãs)', () => {
    render(<AvisoSemLigacao />)
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })
})

describe('comCache: chaves', () => {
  it('cada leitura guardada tem uma chave só sua (sem isto, sem internet uma leitura recebia os dados de outra)', async () => {
    const { dados, armazem } = montar({}, armazemFalso())
    await dados.carregarMetas()
    await dados.carregarMetasDoPlano()
    const nomes = [...armazem.dados.keys()].map((k) => k.split(':')[2])
    expect(new Set(nomes).size).toBe(nomes.length)
    expect(nomes).toHaveLength(2)
  })

  it('sem internet, o histórico de planos não recebe as metas de nutrição', async () => {
    const armazem = armazemFalso()
    const online = montar({ carregarMetas: async () => ({ ok: true, valor: { calorias: 2500, proteinaG: 160 } }) }, armazem)
    await online.dados.carregarMetasDoPlano()
    await online.dados.carregarMetas()
    const offline = montar({ carregarMetasDoPlano: async () => SEM_REDE, carregarMetas: async () => SEM_REDE }, armazem)
    const r = await offline.dados.carregarMetasDoPlano()
    expect(r.ok && Array.isArray(r.valor)).toBe(true)
  })

  it('os «Recentes» da comida não ficam guardados (a chave mudava todos os dias e enchia o telemóvel)', async () => {
    const { dados, armazem } = montar({}, armazemFalso())
    await dados.carregarComidaRecente('2026-11-01')
    expect([...armazem.dados.keys()].some((k) => k.includes('comida-recente'))).toBe(false)
  })
})

describe('comCache: nomes únicos', () => {
  it('nenhum nome de envolver() se repete no código', async () => {
    const { default: fonte } = (await import('./comCache.ts?raw')) as { default: string }
    const nomes = [...fonte.matchAll(/envolver\('([^']+)'/g)].map((m) => m[1])
    expect(nomes.length).toBeGreaterThan(10)
    expect(nomes.filter((n, i) => nomes.indexOf(n) !== i)).toEqual([])
  })
})
