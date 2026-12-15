import { useState } from 'react'
import { pedirTexto } from '../lib/dialogos'
import { fmtFecha, fmtHora } from '../lib/fecha'
import { db } from '../db/db'
import type { Datos } from '../lib/datos'
import { guardarInicio, leerInicio, OPCIONES_INICIO, type Inicio } from '../lib/inicio'
import { guardarTema, leerTema, type Tema } from '../lib/tema'
import { Categorias, MediosDePago } from './ajustes/Catalogos'
import { Etiquetas } from './ajustes/Etiquetas'
import { Grupos } from './ajustes/Grupos'
import { Monedas } from './ajustes/Monedas'
import { Respaldo } from './ajustes/Respaldo'

export function Ajustes({ datos, onRespaldo }: { datos: Datos; onRespaldo: () => void }) {
  const { yo, categorias, grupos } = datos
  const [tema, setTema] = useState<Tema>(leerTema)
  const [inicio, setInicio] = useState(leerInicio)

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
        <h3>Al abrir la app</h3>
        <label className="campo">
          <select
            aria-label="Al abrir la app"
            value={inicio ?? ''}
            onChange={(e) => {
              const v = (e.target.value || null) as Inicio | null
              setInicio(v)
              guardarInicio(v)
            }}
          >
            <option value="">Mostrar los botones</option>
            {OPCIONES_INICIO.map((o) => (
              <option key={o.id} value={o.id}>
                {o.etiqueta}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Monedas datos={datos} />
      <MediosDePago datos={datos} />
      <Categorias categorias={categorias} tipo="gasto" />
      <Categorias categorias={categorias} tipo="ingreso" />
      <Etiquetas datos={datos} />
      <Grupos grupos={grupos} />
      <Respaldo onRespaldo={onRespaldo} />

      <div className="donar">
        <p className="nota">BillIs es gratis y sin anuncios. Si te sirve, podés invitarme un cafecito.</p>
        <a className="secundario" href="https://cafecito.app/juale6125" target="_blank" rel="noreferrer">
          ☕ Invitar un cafecito
        </a>
      </div>

      <p className="nota version">
        BillIs {__APP_VERSION__}, publicada el{' '}
        {fmtFecha(new Date(__APP_FECHA__))} {fmtHora(new Date(__APP_FECHA__))}
      </p>
    </section>
  )
}
