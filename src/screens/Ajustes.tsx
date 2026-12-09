import { useState } from 'react'
import { pedirTexto } from '../lib/dialogos'
import { Bandera } from '../components/Bandera'
import { fmtFecha, fmtHora } from '../lib/fecha'
import { db, setAjuste } from '../db/db'
import { MONEDAS, NOMBRE_MONEDA, type Moneda } from '../db/types'
import type { Datos } from '../lib/datos'
import { MONEDAS_CONVERSOR } from '../lib/conversor'
import { guardarTema, leerTema, type Tema } from '../lib/tema'
import { Categorias, MediosDePago } from './ajustes/Catalogos'
import { Etiquetas } from './ajustes/Etiquetas'
import { FilaCotizacion } from './ajustes/Filas'
import { Grupos } from './ajustes/Grupos'
import { Respaldo } from './ajustes/Respaldo'

export function Ajustes({ datos, onRespaldo }: { datos: Datos; onRespaldo: () => void }) {
  const { yo, categorias, multimoneda, grupos, monedas } = datos
  const [tema, setTema] = useState<Tema>(leerTema)

  /** Activa o desactiva una de las otras monedas (el peso está siempre). */
  const alternarMoneda = (m: Moneda) =>
    setAjuste(
      'monedas',
      monedas.includes(m) ? monedas.filter((x) => x !== m && x !== 'ARS') : [...monedas.filter((x) => x !== 'ARS'), m],
    )

  return (
    <section className="pantalla">
      <div className="tarjeta">
        <h3>Tu nombre</h3>
        <div className="item-ajuste">
          <span>{yo?.nombre}</span>
          <button
            className="enlace"
            onClick={async () => {
              const nombre = await pedirTexto({ titulo: 'Tu nombre', valor: yo?.nombre ?? '', boton: 'Guardar' })
              if (nombre && yo) await db.personas.update(yo.id, { nombre, modificadoEn: Date.now() })
            }}
          >
            Cambiar
          </button>
        </div>
      </div>

      <div className="tarjeta">
        <h3>Apariencia</h3>
        <div className="segmentos">
          {(['auto', 'claro', 'oscuro'] as Tema[]).map((t) => (
            <button
              key={t}
              aria-pressed={tema === t}
              onClick={() => {
                setTema(t)
                guardarTema(t)
              }}
            >
              {{ auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' }[t]}
            </button>
          ))}
        </div>
      </div>

      <div className="tarjeta">
        <label className="interruptor">
          <input type="checkbox" checked={multimoneda} onChange={(e) => setAjuste('multimoneda', e.target.checked)} />
          <span>Usar otras monedas</span>
        </label>
        {multimoneda && (
          <div className="chips monedas-chips" role="group" aria-label="Otras monedas">
            {MONEDAS.filter((m) => m !== 'ARS').map((m) => (
              <button key={m} type="button" className="chip" aria-pressed={monedas.includes(m)} onClick={() => alternarMoneda(m)}>
                <Bandera codigo={m} /> {NOMBRE_MONEDA[m]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="tarjeta">
        <h3>Cotizaciones</h3>
        <p className="nota">Para el conversor de la calculadora: cuánto vale un dólar en cada moneda.</p>
        <ul className="lista">
          {MONEDAS_CONVERSOR.filter((m) => m.codigo !== 'USD').map((m) => (
            <FilaCotizacion key={m.codigo} moneda={m} cotizaciones={datos.cotizaciones} />
          ))}
        </ul>
      </div>

      <MediosDePago datos={datos} />
      <Categorias categorias={categorias} tipo="gasto" />
      <Categorias categorias={categorias} tipo="ingreso" />
      <Etiquetas datos={datos} />
      <Grupos grupos={grupos} />
      <Respaldo onRespaldo={onRespaldo} />

      <p className="nota version">
        BillIs {__APP_VERSION__}, publicada el{' '}
        {fmtFecha(new Date(__APP_FECHA__))} {fmtHora(new Date(__APP_FECHA__))}
      </p>
    </section>
  )
}
