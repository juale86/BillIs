import type { Ubicacion } from '../db/types'
import { linkMapa } from '../lib/ubicacion'
import { Chips } from './Chips'

/** Dónde se compró (u origen de un ingreso), la ubicación del GPS y los lugares frecuentes como chips. */
export function CampoLugar(props: {
  lugar: string
  esGasto: boolean
  /** Ofrecer "Ubicar" (gasto propio, no al corregir el de otro). */
  conUbicacion: boolean
  ubicacion: Ubicacion | undefined
  ubicando: boolean
  sugerencias: string[]
  onLugar: (l: string) => void
  /** Al salir del campo o elegir un chip: completa precio y categoría según el lugar. */
  onListo: (l: string) => void
  onUbicar: () => void
  onUbicacion: (u: Ubicacion | undefined) => void
}) {
  const { lugar, esGasto, conUbicacion, ubicacion, ubicando, sugerencias, onLugar, onListo, onUbicar, onUbicacion } = props
  return (
    <div className="campo">
      <div className="fila">
        <label className="campo crece">
          <div className="con-boton">
            <input
              value={lugar}
              placeholder={esGasto ? 'Dónde, ej. kiosco o Edenor' : 'Origen, ej. Empresa'}
              aria-label={esGasto ? 'Lugar de compra' : 'Origen'}
              autoComplete="off"
              onChange={(e) => onLugar(e.target.value)}
              onBlur={() => onListo(lugar)}
            />
            {lugar && (
              <button
                type="button"
                className="icono"
                aria-label="Vaciar lugar"
                onClick={() => {
                  onLugar('')
                  onUbicacion(undefined)
                }}
              >
                ✕
              </button>
            )}
          </div>
        </label>
        {conUbicacion && (
          <div className="campo ubicacion">
            {ubicacion ? (
              <div className="con-boton">
                <a className="ubicado" href={linkMapa(ubicacion)} target="_blank" rel="noreferrer" title="Ver en el mapa">
                  ±{ubicacion.precision} m
                </a>
                <button type="button" className="icono" aria-label="Quitar ubicación" onClick={() => onUbicacion(undefined)}>
                  ✕
                </button>
              </div>
            ) : (
              <button type="button" className="ubicar" disabled={ubicando} onClick={onUbicar}>
                <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7z" fill="none" stroke="currentColor" strokeWidth="2.5" />
                  <circle cx="12" cy="9" r="2.5" fill="currentColor" />
                </svg>
                {ubicando ? 'Buscando…' : 'Ubicar'}
              </button>
            )}
          </div>
        )}
      </div>
      <Chips
        opciones={sugerencias}
        activo={lugar}
        onElegir={(l) => {
          onLugar(l)
          onListo(l)
        }}
      />
    </div>
  )
}
