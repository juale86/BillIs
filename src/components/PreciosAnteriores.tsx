import { useState } from 'react'
import type { Id, Movimiento } from '../db/types'
import { fmtFecha } from '../lib/fecha'
import { fmt } from '../lib/money'
import { preciosDe, resumenPrecios } from '../lib/precios'
import { BotonCerrar } from './BotonCerrar'

/** "Precios anteriores (5)" debajo del precio: abre la lista de las veces que se compró el producto. */
export function PreciosAnteriores({ movimientos, descripcion, sinId }: { movimientos: Movimiento[]; descripcion: string; sinId?: Id }) {
  const [abierto, setAbierto] = useState(false)
  const precios = preciosDe(movimientos, descripcion, sinId)
  const r = resumenPrecios(precios)
  if (!r) return null
  const cambio =
    r.cambioPct === null ? '' : r.cambioPct === 0 ? ' · Igual que la primera vez' : ` · ${r.cambioPct > 0 ? 'Subió' : 'Bajó'} ${Math.abs(r.cambioPct)}% desde la primera vez`
  const dondeYCuando = (p: (typeof precios)[number]) => [fmtFecha(p.fecha), p.lugar].filter(Boolean).join(' · ')

  return (
    <>
      <button type="button" className="enlace" onClick={() => setAbierto(true)}>
        Precios anteriores ({precios.length})
      </button>
      {abierto && (
        <div className="hoja-fondo" onClick={() => setAbierto(false)}>
          <div className="hoja" role="dialog" aria-label="Precios anteriores" onClick={(e) => e.stopPropagation()}>
            <div className="menu-seccion">
              <div className="hoja-cab">
                <h3>Precios de {descripcion.trim()}</h3>
                <BotonCerrar onClick={() => setAbierto(false)} />
              </div>
              <p className="calculo">
                Más barato {fmt(r.barato.cent, r.moneda)} ({dondeYCuando(r.barato)}){cambio}
              </p>
              <ul className="lista">
                {precios.map((p) => (
                  <li key={p.id} className="item-ajuste">
                    <span>
                      {dondeYCuando(p)}
                      {p.marca && <small className="item-det">{p.marca}</small>}
                    </span>
                    <span className={'mov-monto' + (p === r.barato ? ' ingreso' : '')}>{fmt(p.cent, p.moneda)}</span>
                  </li>
                ))}
              </ul>
              <p className="nota">Precio por unidad, sin promo.</p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
