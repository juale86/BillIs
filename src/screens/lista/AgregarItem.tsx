import type { Datos } from '../../lib/datos'
import { hayFiltrosLista, type FiltrosLista } from '../../lib/listas'
import type { FormItem } from './useAgregarItem'

interface Props {
  f: FormItem
  grupos: Datos['grupos']
  filtros: FiltrosLista
  setFiltros: (f: FiltrosLista) => void
  /** Puede agregar (con la lista abierta). */
  agrega: boolean
  puedeComprar: boolean
}

/**
 * Los dos campos de arriba ("Agregar a la lista" y "Buscar y filtrar") y, al agregar o corregir (tocando un pendiente),
 * cantidad, marca, grupo y los botones.
 */
export function AgregarItem({ f, grupos, filtros, setFiltros, agrega, puedeComprar }: Props) {
  const { modo, setModo, editando, nuevo, setNuevo, cantidad, setCantidad, marca, setMarca, grupoNuevo, setGrupoElegido } = f
  const { setVerSug, sugerencias, refNuevo, refDetalle, terminarDeEditar, guardarEdicion, agregar, quizasCerrarAgregar } = f
  return (

    <form
      className="agregar-item"
      onSubmit={(e) => {
        e.preventDefault()
        if (editando) guardarEdicion()
        else agregar(false)
      }}
    >
      <div className="entradas-lista">
        {(agrega || editando) && (
          <div className="campo">
            <input
              ref={refNuevo}
              value={nuevo}
              placeholder="Agregar a la lista"
              aria-label={editando ? `Producto (corrigiendo ${editando.nombre})` : 'Agregar a la lista'}
              autoComplete="off"
              enterKeyHint="next"
              onChange={(e) => {
                setNuevo(e.target.value)
                setVerSug(true)
              }}
              onKeyDown={(e) => {
                // "Siguiente" del teclado: pasa a la cantidad (y de ahí a la marca) en vez de agregar.
                if (e.key !== 'Enter') return
                e.preventDefault()
                setVerSug(false)
                if (nuevo.trim()) refDetalle.current?.querySelector<HTMLInputElement>('input[aria-label="Cantidad"]')?.focus()
              }}
              onFocus={() => {
                setModo('agregar')
                setVerSug(true)
              }}
              onBlur={() => {
                setVerSug(false)
                quizasCerrarAgregar()
              }}
            />
            {!editando && sugerencias.length > 0 && (
              <ul className="sugerencias">
                {sugerencias.map((s) => (
                  <li key={s}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setNuevo(s)
                        setVerSug(false)
                      }}
                    >
                      {s}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="campo">
          <input
            type="search"
            value={filtros.texto}
            placeholder="Buscar y filtrar"
            aria-label="Buscar y filtrar"
            autoComplete="off"
            enterKeyHint="search"
            onChange={(e) => setFiltros({ ...filtros, texto: e.target.value })}
            onFocus={() => {
              if (editando) terminarDeEditar()
              setModo('buscar')
            }}
            onBlur={() => {
              if (!hayFiltrosLista(filtros)) setModo((m) => (m === 'buscar' ? null : m))
            }}
            onKeyDown={(e) => {
              // Enter acá busca (cierra el teclado), no agrega.
              if (e.key === 'Enter') {
                e.preventDefault()
                e.currentTarget.blur()
              }
            }}
          />
        </div>
      </div>

      {modo === 'agregar' && (agrega || editando) && (
        <div className="agregar-detalle" ref={refDetalle} onBlur={quizasCerrarAgregar}>
          <div className="fila">
            <label className="campo chico">
              <input
                value={cantidad}
                onChange={(e) => setCantidad(e.target.value)}
                placeholder="Cant"
                aria-label="Cantidad"
                enterKeyHint="next"
                onKeyDown={(e) => {
                  if (e.key !== 'Enter') return
                  e.preventDefault()
                  refDetalle.current?.querySelector<HTMLInputElement>('input[aria-label="Marca"]')?.focus()
                }}
              />
            </label>
            <label className="campo crece">
              <input value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Marca" aria-label="Marca" enterKeyHint="done" />
            </label>
            <label className="campo grupo-campo">
              <select
                aria-label="Grupo"
                className={grupoNuevo ? '' : 'resaltado'}
                value={grupoNuevo ?? ''}
                onChange={(e) => setGrupoElegido(e.target.value || null)}
              >
                <option value="">Grupo</option>
                {grupos.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.corto}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {/* Mismo formulario para agregar y para corregir (tocando un pendiente); solo cambian los botones. */}
          <div className="fila botones-agregar">
            {editando ? (
              <>
                <button type="submit" className="primario" disabled={!nuevo.trim()}>
                  Guardar
                </button>
                <button
                  type="button"
                  className="secundario"
                  onClick={() => {
                    terminarDeEditar()
                    setModo(null)
                  }}
                >
                  Cancelar
                </button>
              </>
            ) : (
              <>
                <button type="submit" className="primario" disabled={!nuevo.trim()}>
                  Agregar
                </button>
                {puedeComprar && (
                  <button type="button" className="secundario" disabled={!nuevo.trim()} onClick={() => agregar(true)}>
                    Agregar y comprar
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </form>
  )
}
