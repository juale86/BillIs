import type { Moneda } from '../db/types'
import { financiadoDe, type Interes } from '../lib/cuotas'
import { conMiles, fmt, montoAInput } from '../lib/money'

const aTexto = (cent: number) => conMiles(montoAInput(cent))

/** En Pagar, con cuotas: total financiado o valor de cada cuota (se escribe uno y se calcula el otro), y el interés. */
export function CamposInteres(props: {
  n: number
  moneda: Moneda
  contadoCent: number
  valor: Interes
  onCambio: (i: Interes) => void
}) {
  const { n, moneda, contadoCent, valor, onCambio } = props
  const financiado = financiadoDe(valor, n)
  const total = financiado ?? contadoCent
  const interes = financiado && contadoCent > 0 ? ((financiado - contadoCent) / contadoCent) * 100 : 0
  const campo = (c: Interes['campo'], etiqueta: string, calculado: number) => (
    <label className="campo crece">
      <span>{etiqueta}</span>
      <input
        inputMode="decimal"
        value={valor.campo === c ? valor.texto : financiado ? aTexto(calculado) : ''}
        placeholder={aTexto(c === 'total' ? contadoCent : Math.round(contadoCent / n))}
        onChange={(e) => onCambio({ campo: c, texto: conMiles(e.target.value) })}
      />
    </label>
  )
  return (
    <>
      <div className="fila">
        {campo('total', 'Total financiado', total)}
        {campo('cuota', 'Valor de cada cuota', Math.round(total / n))}
      </div>
      <p className="calculo">
        {n} cuotas de {fmt(Math.round(total / n), moneda)}
        {Math.round(interes * 10) !== 0 &&
          ` · interés ${interes.toLocaleString('es-AR', { maximumFractionDigits: 1 })}% (${fmt(total - contadoCent, moneda)})`}
      </p>
    </>
  )
}
