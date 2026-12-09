import { aInputFecha, desdeInput } from '../lib/fecha'
import { CampoFecha } from './CampoFecha'

/**
 * La fecha y hora del movimiento o, en una factura, el día que vence. "Ahora" vuelve a la hora
 * actual cuando la fecha se eligió a mano (o vino de la compra en curso).
 */
export function FechaMov(props: {
  fecha: number
  /** Factura: solo el día, con la etiqueta "Vence". */
  vence: boolean
  /** Mostrar "Ahora". */
  conAhora: boolean
  onFecha: (t: number) => void
  onAhora: () => void
}) {
  const { fecha, vence, conAhora, onFecha, onAhora } = props
  return (
    <div className="campo fecha">
      {conAhora && (
        <button type="button" className="enlace mini ahora" onClick={onAhora}>
          Ahora
        </button>
      )}
      {vence ? (
        <div className="vence">
          <span>Vence</span>
          <CampoFecha
            tipo="date"
            etiqueta="Vence"
            valor={aInputFecha(fecha).slice(0, 10)}
            onCambio={(v) => {
              const d = desdeInput(v)
              if (d) onFecha(d.setHours(12))
            }}
          />
        </div>
      ) : (
        <CampoFecha
          tipo="datetime-local"
          etiqueta="Fecha"
          valor={aInputFecha(fecha)}
          onCambio={(v) => {
            const d = desdeInput(v)
            if (d) onFecha(d.getTime())
          }}
        />
      )}
    </div>
  )
}
