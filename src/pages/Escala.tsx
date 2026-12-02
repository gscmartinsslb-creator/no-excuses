type Props = {
  nome: string
  legenda: string
  /** O que significa o 1 e o 5 (para quem usa leitor de ecrã e para quem vê). */
  extremos: readonly [string, string]
  valor: number | null
  aoMudar: (valor: number) => void
  erro?: string | undefined
}

/** Escolha de 1 a 5 (sono, energia, humor). */
export function Escala({ nome, legenda, extremos, valor, aoMudar, erro }: Props) {
  return (
    <fieldset className="escala">
      <legend className="label">{legenda}</legend>
      <div className="escala__opcoes">
        {[1, 2, 3, 4, 5].map((n) => (
          <label key={n} className="escala__opcao">
            <input
              type="radio"
              name={nome}
              value={n}
              checked={valor === n}
              onChange={() => aoMudar(n)}
              aria-label={`${n} de 5${n === 1 ? ` (${extremos[0]})` : n === 5 ? ` (${extremos[1]})` : ''}`}
            />
            <span aria-hidden="true">{n}</span>
          </label>
        ))}
      </div>
      <p className="muted escala__extremos" aria-hidden="true">
        <span>{extremos[0]}</span>
        <span>{extremos[1]}</span>
      </p>
      {erro ? <p className="error-text">{erro}</p> : null}
    </fieldset>
  )
}
