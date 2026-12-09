import { useState } from 'react'
import { Bandera } from '../../components/Bandera'
import { setAjuste } from '../../db/db'
import type { Moneda } from '../../db/types'
import { CLAVE_COTIZACIONES, fmtCot, redondear, type Cotizaciones } from '../../lib/conversor'
import { conMiles, parseMonto } from '../../lib/money'

const leer = (t: string) => (parseMonto(t) ?? 0) / 100
const aTexto = (dolares: number | undefined) => (dolares ? conMiles(String(redondear(1 / dolares)).replace('.', ',')) : '')

/**
 * "1 US$ = [1.538,46] [bandera] ARS" en grande, como se piensa en Argentina, y debajo la cuenta
 * al revés ("1 ARS = 0,00065 US$"). Se guarda (en dólares por unidad) al escribir un número válido.
 * ↻ trae la cotización oficial de hoy; las monedas agregadas se pueden quitar.
 */
export function FilaCotizacion(props: {
  moneda: Moneda
  cotizaciones: Cotizaciones
  /** Trae y guarda la de hoy; devuelve los dólares por unidad, o null si no pudo. */
  onTraer: () => Promise<number | null>
  onQuitar?: () => void
}) {
  const { moneda, cotizaciones, onTraer, onQuitar } = props
  const actual = cotizaciones[moneda]
  const [texto, setTexto] = useState(() => aTexto(actual))
  const [trayendo, setTrayendo] = useState(false)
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
            aria-label={`Cuánto vale 1 dólar en ${moneda}`}
            aria-invalid={!valido}
            onChange={(e) => {
              const t = conMiles(e.target.value)
              setTexto(t)
              const v = leer(t)
              if (t.trim() && Number.isFinite(v) && v > 0 && 1 / v !== actual)
                setAjuste(CLAVE_COTIZACIONES, { ...cotizaciones, [moneda]: 1 / v })
            }}
          />
        </label>
        <span className="cotizacion-moneda">
          <Bandera codigo={moneda} /> {moneda}
        </span>
        <button
          type="button"
          className="icono"
          aria-label={`Traer la cotización de hoy de ${moneda}`}
          title="Traer la cotización de hoy"
          disabled={trayendo}
          onClick={async () => {
            setTrayendo(true)
            const cot = await onTraer()
            setTrayendo(false)
            if (cot) setTexto(aTexto(cot))
          }}
        >
          ↻
        </button>
      </div>
      <div className="cotizacion-pie">
        {valido && (
          <small>
            1 {moneda} = {fmtCot(1 / valor)} US$
          </small>
        )}
        {onQuitar && (
          <button type="button" className="enlace peligro" onClick={onQuitar}>
            Quitar
          </button>
        )}
      </div>
    </li>
  )
}

/** Un método, categoría o grupo con Renombrar (o Editar) y Borrar; los grupos, además, con flechas para cambiar el orden. */
export function FilaEditable(props: {
  nombre: string
  detalle?: string
  accion?: string
  onRenombrar: () => void
  onBorrar: () => void
  /** Sin la función, la flecha se ve apagada (el primero no sube, el último no baja). */
  onSubir?: () => void
  onBajar?: () => void
  conOrden?: boolean
}) {
  const { nombre, detalle, accion = 'Renombrar', onRenombrar, onBorrar, onSubir, onBajar, conOrden } = props
  return (
    <li className="item-ajuste">
      <span>
        {nombre}
        {detalle && <small className="item-det">{detalle}</small>}
      </span>
      {conOrden && (
        <span className="orden-flechas">
          <button className="icono" aria-label={`Subir ${nombre}`} disabled={!onSubir} onClick={onSubir}>
            ↑
          </button>
          <button className="icono" aria-label={`Bajar ${nombre}`} disabled={!onBajar} onClick={onBajar}>
            ↓
          </button>
        </span>
      )}
      <button className="enlace" onClick={onRenombrar}>
        {accion}
      </button>
      <button className="enlace peligro" onClick={onBorrar}>
        Borrar
      </button>
    </li>
  )
}
