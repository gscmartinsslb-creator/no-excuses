import type { Opcao } from './opcoes'

type Props<T extends string | number> = {
  nome: string
  /** id do elemento (ex.: o título) que dá nome ao grupo, para leitores de ecrã. */
  rotuloId: string
  opcoes: readonly Opcao<T>[]
  valor: T | null
  aoMudar: (valor: T) => void
  /** Opções curtas (ex.: números) numa só linha. */
  emLinha?: boolean
}

/** Escolha única, feita com botões de rádio verdadeiros (teclado e leitores de ecrã funcionam). */
export function GrupoOpcoes<T extends string | number>({ nome, rotuloId, opcoes, valor, aoMudar, emLinha }: Props<T>) {
  return (
    <div role="radiogroup" aria-labelledby={rotuloId} className={emLinha ? 'opcoes opcoes--linha' : 'opcoes'}>
      {opcoes.map((o) => (
        <label key={String(o.valor)} className="opcao">
          <input
            type="radio"
            className="opcao-input"
            name={nome}
            value={String(o.valor)}
            checked={valor === o.valor}
            onChange={() => aoMudar(o.valor)}
          />
          <span className="opcao-corpo">
            <span className="opcao-titulo">{o.titulo}</span>
            {o.descricao ? <span className="muted">{o.descricao}</span> : null}
          </span>
        </label>
      ))}
    </div>
  )
}
