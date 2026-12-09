import { useState, type Ref } from 'react'
import type { Moneda } from '../db/types'
import { nombreMonedas, simbolo } from '../lib/monedas'
import { conMiles } from '../lib/money'
import { MenuMoneda } from './MenuMoneda'

/** El monto grande del formulario, con el signo de la moneda y, si hay más de una, el menú para elegirla. */
export function CampoMonto(props: {
  refMonto: Ref<HTMLInputElement>
  /** Pinta el signo: gasto o ingreso. */
  tipo: 'gasto' | 'ingreso'
  etiqueta: string
  /** Como se escribió (con o sin puntos de miles). */
  valor: string
  onValor: (v: string) => void
  moneda: Moneda
  monedas: Moneda[]
  onMoneda: (m: Moneda) => void
}) {
  const { refMonto, tipo, etiqueta, valor, onValor, moneda, monedas, onMoneda } = props
  const [eligiendo, setEligiendo] = useState(false)
  const visible = conMiles(valor)
  return (
    <label className="campo crece">
      <div className="monto-fila">
        <span className={'signo ' + tipo} aria-hidden="true">
          {simbolo(moneda)}
        </span>
        <input
          ref={refMonto}
          className="monto"
          aria-label={etiqueta}
          value={visible}
          // Los montos grandes achican la letra para que se vean enteros (entran ~7 cifras).
          style={visible.length > 7 ? { fontSize: `calc(var(--t-cifra) * ${7 / visible.length})` } : undefined}
          inputMode="decimal"
          placeholder="0"
          autoComplete="off"
          onChange={(e) => onValor(conMiles(e.target.value))}
        />
        {monedas.length > 1 && (
          <MenuMoneda
            moneda={moneda}
            opciones={monedas.map((m) => ({ codigo: m, nombre: nombreMonedas(m) }))}
            abierto={eligiendo}
            onAbrir={() => setEligiendo(!eligiendo)}
            onElegir={(m) => {
              onMoneda(m)
              setEligiendo(false)
            }}
          />
        )}
      </div>
    </label>
  )
}
