import { useState } from 'react'
import { lerNumero } from '../lib/numeros'
import { BARRAS_KG, discosPorLado } from './discos'

const kg = (n: number): string => String(n).replace('.', ',')

/** Quantos discos pôr em cada lado da barra. Só faz contas no telemóvel. */
export function CalculadoraDeDiscos() {
  const [total, setTotal] = useState('')
  const [barra, setBarra] = useState(20)
  const valor = lerNumero(total)
  const plano = Number.isFinite(valor) ? discosPorLado(valor, barra) : null

  return (
    <details className="card calculadora">
      <summary>Calculadora de discos</summary>
      <div className="calculadora-corpo">
        <label className="calculadora-campo">
          <span>Carga total (kg)</span>
          <input
            className="field"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={total}
            onChange={(e) => setTotal(e.target.value)}
          />
        </label>
        <label className="calculadora-campo">
          <span>Barra</span>
          <select className="field input" value={barra} onChange={(e) => setBarra(Number(e.target.value))}>
            {BARRAS_KG.map((b) => (
              <option key={b} value={b}>
                {b} kg
              </option>
            ))}
          </select>
        </label>
        <p className="calculadora-resultado" role="status">
          {plano === null
            ? 'Escreve a carga total que queres levantar.'
            : plano.tipo === 'menos-que-a-barra'
              ? `Isso é menos do que a barra (${plano.barra} kg).`
              : plano.tipo === 'so-barra'
                ? `Só a barra, sem discos (${plano.barra} kg).`
                : `Em cada lado: ${plano.lado.map(kg).join(' + ')} kg.${
                    plano.falta > 0
                      ? ` Com estes discos fica em ${kg(plano.carregado)} kg (faltam ${kg(plano.falta)} kg).`
                      : ''
                  }`}
        </p>
      </div>
    </details>
  )
}
