/** Hoja de abajo con opciones para elegir una (el grupo de un ítem). */
export function HojaOpciones(props: {
  titulo: string
  opciones: { id: string; etiqueta: string; detalle?: string }[]
  actual: string | null
  onElegir: (id: string) => void
  onCerrar: () => void
}) {
  const { titulo, opciones, actual, onElegir, onCerrar } = props
  return (
    <div className="hoja-fondo" onClick={onCerrar}>
      <div className="hoja" role="dialog" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="menu-seccion">
          <h3>{titulo}</h3>
          <ul className="lista">
            {opciones.map((o) => (
              <li key={o.id}>
                <button
                  className="menu-item"
                  aria-current={o.id === actual}
                  onClick={() => {
                    onElegir(o.id)
                    onCerrar()
                  }}
                >
                  {o.etiqueta}
                  {o.detalle && <small> {o.detalle}</small>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}
