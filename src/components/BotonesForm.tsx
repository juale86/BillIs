/** Qué se está haciendo en el formulario de movimiento: define los botones de abajo. */
type ModoForm = 'nuevo' | 'editando' | 'factura' | 'lista' | 'correccion'

/**
 * Los botones de abajo del formulario. Los de tipo submit los maneja el formulario (Enter también
 * guarda): en uno nuevo es "Guardar y agregar otro"; desde la lista o corrigiendo, guardar y cerrar.
 */
export function BotonesForm(props: {
  modo: ModoForm
  guardando: boolean
  /** El gasto empieza una compra: el botón principal es "Guardar y pagar". */
  pagarAlGuardar: boolean
  onGuardar: (pagar: boolean) => void
}) {
  const { modo, guardando, pagarAlGuardar, onGuardar } = props
  if (modo === 'correccion' || modo === 'lista')
    return (
      <footer className="acciones">
        <button type="submit" className="primario" disabled={guardando}>
          {modo === 'correccion' ? 'Guardar corrección' : 'Guardar'}
        </button>
      </footer>
    )
  if (modo === 'editando' || modo === 'factura')
    return (
      <footer className="acciones">
        <button type="button" className="primario" disabled={guardando} onClick={() => onGuardar(false)}>
          {modo === 'editando' ? 'Guardar cambios' : 'Guardar factura'}
        </button>
      </footer>
    )
  return (
    <footer className="acciones">
      <button type="submit" className="secundario" disabled={guardando}>
        Guardar y agregar otro
      </button>
      <button type="button" className="primario" disabled={guardando} onClick={() => onGuardar(pagarAlGuardar)}>
        {pagarAlGuardar ? 'Guardar y pagar' : 'Guardar'}
      </button>
    </footer>
  )
}
