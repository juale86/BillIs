import { getAjuste, setAjuste } from '../../db/db'
import { avisar } from '../../lib/avisos'
import { pedirTexto } from '../../lib/dialogos'
import { CLAVE_GRUPOS, nuevoIdGrupo, type Grupo } from '../../lib/grupos'
import { FilaEditable } from './Filas'

// Se guardan enteros en un ajuste de este teléfono.
const guardarGrupos = (gs: Grupo[]) => setAjuste(CLAVE_GRUPOS, gs)

/** Los grupos de la lista de compras, en el orden del recorrido del súper. */
export function Grupos({ grupos }: { grupos: Grupo[] }) {
  async function renombrarGrupo(g: Grupo) {
    const nombre = await pedirTexto({ titulo: `Renombrar "${g.nombre}"`, valor: g.nombre, boton: 'Renombrar' })
    if (!nombre || nombre === g.nombre) return
    await guardarGrupos(grupos.map((x) => (x.id === g.id ? { ...x, nombre, corto: nombre } : x)))
    avisar(`Renombraste "${g.nombre}" a "${nombre}"`, () =>
      guardarGrupos(grupos.map((x) => (x.id === g.id ? g : x))),
    )
  }

  async function borrarGrupo(g: Grupo) {
    const i = grupos.findIndex((x) => x.id === g.id)
    await guardarGrupos(grupos.filter((x) => x.id !== g.id))
    // Se repone en su lugar, sobre los grupos que haya en ese momento.
    avisar(`Borraste "${g.nombre}". Sus ítems quedan sin grupo`, async () => {
      const guardados = await getAjuste<Grupo[] | null>(CLAVE_GRUPOS, null)
      const resto = (guardados ?? []).filter((x) => x.id !== g.id)
      await guardarGrupos([...resto.slice(0, i), g, ...resto.slice(i)])
    })
  }

  /** Cambia un grupo con el de al lado (d = -1 sube, 1 baja). */
  function mover(i: number, d: -1 | 1) {
    const gs = [...grupos]
    ;[gs[i], gs[i + d]] = [gs[i + d], gs[i]]
    void guardarGrupos(gs)
  }

  async function agregarGrupo() {
    const nombre = await pedirTexto({ titulo: 'Nuevo grupo', texto: 'Por ejemplo Verdulería o Limpieza.', boton: 'Agregar' })
    if (!nombre) return
    await guardarGrupos([...grupos, { id: nuevoIdGrupo(), nombre, corto: nombre }])
  }

  return (
    <div className="tarjeta">
      <h3>Grupos de la lista de compras</h3>
      <p className="nota">El orden "Por grupos" de la lista sigue este recorrido del súper. Cambialo con las flechas.</p>
      <ul className="lista">
        {grupos.map((g, i) => (
          <FilaEditable
            key={g.id}
            nombre={g.nombre}
            onRenombrar={() => renombrarGrupo(g)}
            onBorrar={() => borrarGrupo(g)}
            conOrden
            onSubir={i > 0 ? () => mover(i, -1) : undefined}
            onBajar={i < grupos.length - 1 ? () => mover(i, 1) : undefined}
          />
        ))}
      </ul>
      <button className="enlace" onClick={agregarGrupo}>
        + Agregar
      </button>
    </div>
  )
}
