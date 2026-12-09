import type { Ref } from 'react'
import { seleccionarTodo } from './seleccionarTodo'

/**
 * Producto (o concepto de un ingreso) con sus sugerencias, la marca con las ya compradas como chips
 * y la cantidad. Qué se completa al elegir o al salir de cada campo lo decide el formulario.
 */
export function FilaProducto(props: {
  refDesc: Ref<HTMLInputElement>
  esGasto: boolean
  descripcion: string
  onDescripcion: (d: string) => void
  sugerencias: string[]
  onVerSugerencias: (ver: boolean) => void
  onElegir: (d: string) => void
  /** "Siguiente" del teclado: pasar al precio. */
  onSiguiente: () => void
  onSalir: () => void
  marca: string
  onMarca: (m: string) => void
  /** Marcas ya compradas de este producto que coinciden con lo escrito (hasta 3). */
  chipsMarca: string[]
  onElegirMarca: (m: string) => void
  onSalirMarca: () => void
  cantidad: string
  onCantidad: (c: string) => void
}) {
  const { refDesc, ...p } = props
  return (
    <div className="fila">
      <label className="campo crece">
        <input
          ref={refDesc}
          value={p.descripcion}
          placeholder={p.esGasto ? 'Ej. Leche entera' : 'Concepto, ej. Sueldo'}
          aria-label={p.esGasto ? 'Producto' : 'Concepto'}
          autoComplete="off"
          enterKeyHint="next"
          onChange={(e) => p.onDescripcion(e.target.value)}
          onKeyDown={(e) => {
            // "Siguiente" del teclado: salta al precio en vez de intentar guardar.
            if (e.key !== 'Enter') return
            e.preventDefault()
            p.onSiguiente()
          }}
          onFocus={() => p.onVerSugerencias(true)}
          onBlur={p.onSalir}
        />
        {p.sugerencias.length > 0 && (
          <ul className="sugerencias">
            {p.sugerencias.map((s) => (
              <li key={s}>
                <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => p.onElegir(s)}>
                  {s}
                </button>
              </li>
            ))}
          </ul>
        )}
      </label>
      {p.esGasto && (
        <>
          {/* Las marcas ya compradas aparecen dentro del campo: un toque elige; si no está, se escribe al lado. */}
          <label className={'campo crece campo-marca' + (p.chipsMarca.length ? ' con-chips' : '')}>
            {p.chipsMarca.map((m) => (
              <button type="button" key={m} className="chip" onMouseDown={(e) => e.preventDefault()} onClick={() => p.onElegirMarca(m)}>
                {m}
              </button>
            ))}
            <input
              value={p.marca}
              placeholder={p.chipsMarca.length ? 'Otra' : 'Marca'}
              aria-label="Marca"
              autoComplete="off"
              onChange={(e) => p.onMarca(e.target.value)}
              onBlur={p.onSalirMarca}
            />
          </label>
          <label className="campo cant">
            <input
              value={p.cantidad}
              placeholder="Cant"
              aria-label="Cantidad"
              inputMode="numeric"
              onChange={(e) => p.onCantidad(e.target.value)}
              onFocus={seleccionarTodo}
            />
          </label>
        </>
      )}
    </div>
  )
}
