import { NombreItem } from '../../components/NombreItem'
import type { Movimiento } from '../../db/types'
import { textoCantidad } from '../../lib/cantidad'
import type { Datos } from '../../lib/datos'
import { confirmar } from '../../lib/dialogos'
import type { ItemLista } from '../../lib/listas'
import { simbolo } from '../../lib/monedas'
import { fmt } from '../../lib/money'
import { describirPromo } from '../../lib/promo'

/** El renglón chico de un movimiento: promo, cuotas, quién pagó, cotización, corrección, comentario. */
function detalle(m: Movimiento, datos: Datos): string {
  const { yo, personas } = datos
  const nombre = (id?: string) => personas.find((p) => p.id === id)?.nombre ?? ''
  const partes: string[] = []
  if (m.promo) partes.push(describirPromo(m.promo))
  if (m.cuotas) partes.push(`${m.cuotas.cantidad} cuotas`)
  if (m.tipo === 'gasto' && m.pagadorId && m.pagadorId !== yo?.id) partes.push(`pagó ${nombre(m.pagadorId)}`)
  if (m.tipo === 'cambio' && m.cambio) {
    // La cotización, contra el peso: "1 US$ = $ 1.450".
    const vendi = m.moneda !== 'ARS'
    const ext = vendi ? m.totalCent : m.cambio.totalCent
    const ars = vendi ? m.cambio.totalCent : m.totalCent
    partes.push(`1 ${simbolo(vendi ? m.moneda : m.cambio.moneda)} = ${fmt(Math.round((ars / ext) * 100))}`)
    if (m.lugar) partes.push(m.lugar)
  }
  if (m.tipo === 'pagoDeuda') partes.push(m.pagadorId === yo?.id ? `a ${nombre(m.contraparteId)}` : `de ${nombre(m.pagadorId)}`)
  // Lo corrigió el dueño de la lista (tus propios cambios no se marcan).
  if (m.historial && m.historial.editadoPor !== yo?.nombre) partes.push(`corrigió ${m.historial.editadoPor}`)
  if (m.comentario) partes.push(`“${m.comentario}”`)
  return partes.join(', ')
}

/** Un movimiento tuyo: tocarlo lo edita (un pago de deuda solo se puede borrar). */
export function FilaMov({ m, datos, onEditar, onBorrar }: {
  m: Movimiento
  datos: Datos
  onEditar: (m: Movimiento) => void
  onBorrar: (m: Movimiento) => void
}) {
  const det = detalle(m, datos)
  return (
    <li>
      <button
        className="mov"
        onClick={async () =>
          m.tipo === 'pagoDeuda'
            ? (await confirmar({ titulo: '¿Borrar este pago de deuda?', boton: 'Borrar', peligro: true })) && onBorrar(m)
            : onEditar(m)
        }
      >
        <span className="mov-texto">
          {m.tipo === 'pagoDeuda' ? (
            <span className="mov-desc">Pago de deuda</span>
          ) : (
            <NombreItem nombre={m.descripcion} marca={m.marca} cantidad={m.cantidad > 1 ? textoCantidad(m.cantidad) : ''} />
          )}
          {det && <span className="mov-det">{det}</span>}
          {!!m.etiquetas?.length && (
            <span className="mov-etiquetas">
              {m.etiquetas.map((e) => (
                <span key={e} className="etiqueta chica">
                  {e}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className={'mov-monto ' + m.tipo}>
          {m.tipo === 'ingreso' ? '+' : m.tipo === 'gasto' ? '−' : ''}
          {fmt(m.totalCent, m.moneda)}
          {m.cambio && <small>→ {fmt(m.cambio.totalCent, m.cambio.moneda)}</small>}
          {m.tipo === 'gasto' && m.miParteCent !== undefined && m.miParteCent !== m.totalCent && (
            <small>tu parte {fmt(m.miParteCent, m.moneda)}</small>
          )}
        </span>
      </button>
    </li>
  )
}

/**
 * Lo que compró otro miembro: se ve y se busca, pero solo quien lo compró lo puede cambiar.
 * El dueño de la lista lo toca para corregir el nombre, la marca y la cantidad (`onCorregir`).
 */
export function FilaAjena({ it, onCorregir }: { it: ItemLista; onCorregir?: () => void }) {
  const Fila = onCorregir ? 'button' : 'div'
  return (
    <li>
      <Fila className="mov ajeno" {...(onCorregir ? { onClick: onCorregir, 'aria-label': `Corregir ${it.nombre}` } : {})}>
        <span className="mov-texto">
          <NombreItem nombre={it.nombre} marca={it.marca} cantidad={textoCantidad(it.cantidad)} />
          <span className="mov-det">
            compró {it.compradoPor ?? 'otro'}
            {it.corregidoPor && `, corrigió ${it.corregidoPor}`}
          </span>
        </span>
        <span className="mov-monto">{it.montoCent !== null ? fmt(it.montoCent, it.moneda ?? 'ARS') : 'sin monto'}</span>
      </Fila>
    </li>
  )
}
