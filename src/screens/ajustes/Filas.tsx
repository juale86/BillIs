import { useState } from 'react'
import { Bandera } from '../../components/Bandera'
import { setAjuste } from '../../db/db'
import { CLAVE_COTIZACIONES, redondear, type Cotizaciones, type MonedaConversor } from '../../lib/conversor'
import { conMiles, parseMonto } from '../../lib/money'

const leer = (t: string) => (parseMonto(t) ?? 0) / 100

const fmtCot = (v: number) => v.toLocaleString('es-AR', { maximumSignificantDigits: 4 })

/**
 * "1 US$ = [1.538,46] [bandera] ARS" en grande, como se piensa en Argentina, y debajo la cuenta
 * al revés ("1 ARS = 0,00065 US$"). Se guarda (en dólares por unidad) al escribir un número válido.
 */
export function FilaCotizacion({ moneda, cotizaciones }: { moneda: MonedaConversor; cotizaciones: Cotizaciones }) {
  const actual = cotizaciones[moneda.codigo]
  const [texto, setTexto] = useState(() => conMiles(String(redondear(1 / actual)).replace('.', ',')))
  const valor = leer(texto)
  const valido = texto.trim() !== '' && Number.isFinite(valor) && valor > 0
  return (
    <li className="cotizacion">
      <div className="cotizacion-linea">
        <span>1 US$ =</span>
        <label className="campo">
          <input
            value={texto}
            inputMode="decimal"
            aria-label={`Cuánto vale 1 dólar en ${moneda.codigo}`}
            aria-invalid={!valido}
            onChange={(e) => {
              const t = conMiles(e.target.value)
              setTexto(t)
              const v = leer(t)
              if (t.trim() && Number.isFinite(v) && v > 0 && 1 / v !== actual)
                setAjuste(CLAVE_COTIZACIONES, { ...cotizaciones, [moneda.codigo]: 1 / v })
            }}
          />
        </label>
        <span className="cotizacion-moneda">
          <Bandera codigo={moneda.codigo} /> {moneda.codigo}
        </span>
      </div>
      {valido && (
        <small>
          1 {moneda.codigo} = {fmtCot(1 / valor)} US$
        </small>
      )}
    </li>
  )
}

/** Un método, categoría o grupo con Renombrar (o Editar) y Borrar. */
export function FilaEditable(props: { nombre: string; detalle?: string; accion?: string; onRenombrar: () => void; onBorrar: () => void }) {
  const { nombre, detalle, accion = 'Renombrar', onRenombrar, onBorrar } = props
  return (
    <li className="item-ajuste">
      <span>
        {nombre}
        {detalle && <small className="item-det">{detalle}</small>}
      </span>
      <button className="enlace" onClick={onRenombrar}>
        {accion}
      </button>
      <button className="enlace peligro" onClick={onBorrar}>
        Borrar
      </button>
    </li>
  )
}
