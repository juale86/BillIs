import type { Movimiento, Moneda } from '../db/types'
import { sumarMeses } from '../lib/calculos'
import { fmtFecha } from '../lib/fecha'
import { fmt } from '../lib/money'
import { seleccionarTodo } from './seleccionarTodo'

/**
 * Factura por pagar: el interruptor y las cuotas en un gasto nuevo, la nota de qué se va a cargar,
 * la cuota que se edita y el número de factura (opcional).
 */
export function CamposFactura(props: {
  /** Se puede cargar como factura (gasto nuevo cargado a mano). */
  puede: boolean
  activa: boolean
  onActiva: (v: boolean) => void
  cuotas: string
  onCuotas: (v: string) => void
  /** Las cuotas ya leídas (1 a 60). */
  n: number
  /** Primer vencimiento y monto de cada cuota. */
  fecha: number
  montoCent: number
  moneda: Moneda
  /** La cuota que se está editando. */
  editando?: Movimiento
  nro: string
  onNro: (v: string) => void
}) {
  const { puede, activa, onActiva, cuotas, onCuotas, n, fecha, montoCent, moneda, editando, nro, onNro } = props
  const nueva = puede && activa
  return (
    <>
      {puede && (
        <div className="factura">
          <label className="interruptor">
            <input type="checkbox" checked={activa} onChange={(e) => onActiva(e.target.checked)} />
            <span>Factura por pagar</span>
          </label>
          {activa && (
            <>
              <label className="campo cant">
                <input
                  value={cuotas}
                  inputMode="numeric"
                  aria-label="Cuotas de la factura"
                  onChange={(e) => onCuotas(e.target.value)}
                  onFocus={seleccionarTodo}
                />
              </label>
              <span>{n === 1 ? 'cuota' : 'cuotas'}</span>
            </>
          )}
        </div>
      )}
      {nueva && (
        <p className="nota">
          {n > 1
            ? `Se carga una por mes, del ${fmtFecha(fecha)} al ${fmtFecha(sumarMeses(fecha, n - 1))}, cada una de ${fmt(montoCent, moneda)}. `
            : ''}
          Queda por pagar: la pagás desde Movimientos, y antes del vencimiento te avisa la campanita.
        </p>
      )}
      {editando?.factura && (
        <p className="nota">
          Factura, cuota {editando.factura.cuota} de {editando.factura.de}, {editando.porPagar ? 'por pagar' : 'pagada'}. La fecha es el
          vencimiento.
        </p>
      )}
      {(nueva || editando?.factura) && (
        <label className="campo nro-factura">
          <span>Nº de factura</span>
          <input value={nro} placeholder="Opcional" aria-label="Número de factura" autoComplete="off" onChange={(e) => onNro(e.target.value)} />
        </label>
      )}
    </>
  )
}
