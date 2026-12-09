import { useState } from 'react'
import { Bandera } from '../../components/Bandera'
import { BotonCerrar } from '../../components/BotonCerrar'
import { getAjuste, normalizar, setAjuste } from '../../db/db'
import type { Moneda } from '../../db/types'
import { avisar } from '../../lib/avisos'
import { CLAVE_COTIZACIONES, cotizacionesDesde, fmtCot, traerCotizacion, type Cotizaciones } from '../../lib/conversor'
import type { Datos } from '../../lib/datos'
import { confirmar } from '../../lib/dialogos'
import { catalogo, CLAVE_EXTRA, nombreMoneda, nombreMonedas, todasMonedas } from '../../lib/monedas'
import { FilaCotizacion } from './Filas'

/** Guarda la cotización de una moneda sobre las últimas guardadas (no las de la pantalla, que pueden ser viejas). */
async function guardarCotizacion(m: Moneda, v: number) {
  const guardadas = cotizacionesDesde(await getAjuste<Cotizaciones | null>(CLAVE_COTIZACIONES, null))
  await setAjuste(CLAVE_COTIZACIONES, { ...guardadas, [m]: v })
}

/**
 * "Usar otras monedas" (cuáles se ofrecen al cargar, con "Otra moneda" para sumar cualquiera: euro, sol, rupia…)
 * y las cotizaciones contra el dólar, a mano o traídas de internet.
 */
export function Monedas({ datos }: { datos: Datos }) {
  const { multimoneda, monedas, monedasExtra, cotizaciones } = datos
  const [agregando, setAgregando] = useState(false)
  const otras = todasMonedas(monedasExtra).filter((m) => m !== 'ARS')
  const activas = monedas.filter((m) => m !== 'ARS')

  /** Activa o desactiva una de las otras monedas (el peso está siempre). */
  const alternar = (m: Moneda) => setAjuste('monedas', activas.includes(m) ? activas.filter((x) => x !== m) : [...activas, m])

  async function agregar(m: Moneda) {
    setAgregando(false)
    await setAjuste(CLAVE_EXTRA, [...monedasExtra, m])
    await setAjuste('monedas', [...activas, m])
    const cot = await traerCotizacion(m)
    if (cot) await guardarCotizacion(m, cot)
    avisar(
      cot
        ? `Agregaste ${nombreMonedas(m).toLowerCase()}: 1 US$ = ${fmtCot(1 / cot)} ${m}`
        : `Agregaste ${nombreMonedas(m).toLowerCase()}. No se pudo traer la cotización: cargala en Cotizaciones.`,
    )
  }

  async function quitar(m: Moneda) {
    const ok = await confirmar({
      titulo: `¿Quitar ${nombreMonedas(m).toLowerCase()}?`,
      texto: 'Deja de ofrecerse al cargar y en la calculadora. Lo ya anotado en esa moneda queda.',
      boton: 'Quitar',
      peligro: true,
    })
    if (!ok) return
    await setAjuste(CLAVE_EXTRA, monedasExtra.filter((x) => x !== m))
    await setAjuste('monedas', activas.filter((x) => x !== m))
  }

  return (
    <>
      <div className="tarjeta">
        <label className="interruptor">
          <input type="checkbox" checked={multimoneda} onChange={(e) => setAjuste('multimoneda', e.target.checked)} />
          <span>Usar otras monedas</span>
        </label>
        {multimoneda && (
          <div className="chips monedas-chips" role="group" aria-label="Otras monedas">
            {otras.map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={activas.includes(m)} onClick={() => alternar(m)}>
                <Bandera codigo={m} /> {nombreMonedas(m)}
              </button>
            ))}
            <button type="button" className="chip" onClick={() => setAgregando(true)}>
              + Otra moneda
            </button>
          </div>
        )}
      </div>

      <div className="tarjeta">
        <h3>Cotizaciones</h3>
        <p className="nota">Para el conversor de la calculadora: cuánto vale un dólar en cada moneda. ↻ trae la oficial de hoy.</p>
        <ul className="lista">
          {['ARS', ...otras.filter((m) => m !== 'USD')].map((m) => (
              <FilaCotizacion
                // Si la cotización llega después (agregada sin internet), el campo arranca de nuevo con ella.
                key={m + (cotizaciones[m] ? '' : '-sin')}
                moneda={m}
                cotizaciones={cotizaciones}
                onTraer={async () => {
                  const cot = await traerCotizacion(m)
                  if (cot) await guardarCotizacion(m, cot)
                  else avisar('No se pudo traer la cotización. ¿Hay internet?')
                  return cot
                }}
                onQuitar={monedasExtra.includes(m) ? () => quitar(m) : undefined}
              />
            ))}
        </ul>
      </div>

      {agregando && <HojaAgregarMoneda yaEstan={['ARS', ...otras]} onElegir={agregar} onCerrar={() => setAgregando(false)} />}
    </>
  )
}

/** Buscador entre todas las monedas que conoce el teléfono (por nombre o código). */
function HojaAgregarMoneda({ yaEstan, onElegir, onCerrar }: { yaEstan: Moneda[]; onElegir: (m: Moneda) => void; onCerrar: () => void }) {
  const [busqueda, setBusqueda] = useState('')
  const q = normalizar(busqueda)
  const opciones = catalogo().filter((m) => !yaEstan.includes(m.codigo) && (normalizar(m.nombre).includes(q) || m.codigo.toLowerCase().includes(q)))
  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja hoja-monedas" role="dialog" aria-label="Agregar moneda" onClick={(e) => e.stopPropagation()}>
        <div className="menu-seccion">
          <div className="hoja-cab">
            <h3>Agregar moneda</h3>
            <BotonCerrar onClick={onCerrar} />
          </div>
          <label className="campo">
            <input value={busqueda} placeholder="Buscar: euro, sol, EUR…" aria-label="Buscar moneda" onChange={(e) => setBusqueda(e.target.value)} />
          </label>
          <ul className="lista">
            {opciones.map((m) => (
              <li key={m.codigo} className="item-ajuste">
                <button type="button" onClick={() => onElegir(m.codigo)}>
                  <Bandera codigo={m.codigo} /> {nombreMoneda(m.codigo)}
                  <small>{m.codigo}</small>
                </button>
              </li>
            ))}
          </ul>
          {opciones.length === 0 && <p className="nota">No hay ninguna con ese nombre.</p>}
          <p className="nota">Al agregarla se trae su cotización de hoy; después la podés cambiar a mano.</p>
        </div>
      </div>
    </div>
  )
}
