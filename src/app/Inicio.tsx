import { useState, type ReactNode } from 'react'
import { guardarInicio, leerInicio, OPCIONES_INICIO, type Inicio as TInicio } from '../lib/inicio'

const ICONOS: Record<TInicio, ReactNode> = {
  movimiento: (
    <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  ),
  calculadora: (
    <svg width="30" height="34" viewBox="0 0 20 22" aria-hidden="true">
      <rect x="2" y="1.5" width="16" height="19" rx="1.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <rect x="5" y="4.5" width="10" height="4" fill="currentColor" />
      <g fill="currentColor">
        <circle cx="6" cy="12.5" r="1.3" /><circle cx="10" cy="12.5" r="1.3" /><circle cx="14" cy="12.5" r="1.3" />
        <circle cx="6" cy="16.5" r="1.3" /><circle cx="10" cy="16.5" r="1.3" /><circle cx="14" cy="16.5" r="1.3" />
      </g>
    </svg>
  ),
  tareas: (
    <svg width="34" height="34" viewBox="0 0 22 22" aria-hidden="true">
      <circle cx="11" cy="11" r="9.25" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6.6 11.4l3 3 5.8-6.3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  estadisticas: (
    <svg width="34" height="34" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="5" y="11" width="3.6" height="7" rx="0.8" fill="currentColor" />
      <rect x="10.2" y="6" width="3.6" height="12" rx="0.8" fill="currentColor" />
      <rect x="15.4" y="13.5" width="3.6" height="4.5" rx="0.8" fill="currentColor" />
    </svg>
  ),
}

/**
 * Lo primero que se ve al abrir la app mientras no se eligió qué abrir: cuatro botones, y debajo de cada uno
 * un círculo para que la próxima vez la app abra directo ahí (se cambia en Ajustes).
 */
export function Inicio({ onAbrir }: { onAbrir: (op: TInicio) => void }) {
  const [elegido, setElegido] = useState(leerInicio)
  return (
    <section className="inicio">
      <h2>¿Qué querés hacer?</h2>
      <div className="inicio-botones">
        {OPCIONES_INICIO.map((o) => (
          <div key={o.id} className="inicio-opcion">
            <button className="inicio-boton" onClick={() => onAbrir(o.id)}>
              {ICONOS[o.id]}
              <span>{o.etiqueta}</span>
            </button>
            <label className="inicio-defecto">
              <input
                type="radio"
                name="inicio"
                checked={elegido === o.id}
                onChange={() => {
                  setElegido(o.id)
                  guardarInicio(o.id)
                }}
                aria-label={`Abrir siempre en ${o.etiqueta}`}
              />
              <span>Al abrir</span>
            </label>
          </div>
        ))}
      </div>
      <p className="nota">
        {elegido
          ? `La próxima vez la app abre directo en ${OPCIONES_INICIO.find((o) => o.id === elegido)?.etiqueta}. Lo podés cambiar en Ajustes → Al abrir la app.`
          : 'Marcá "Al abrir" debajo de uno para que la app abra directo ahí. Lo podés cambiar en Ajustes → Al abrir la app.'}
      </p>
    </section>
  )
}
