import { getAjuste, setAjuste } from '../../db/db'
import { avisar } from '../../lib/avisos'
import { pedirTexto } from '../../lib/dialogos'
import { CLAVE_GRUPOS, nuevoIdGrupo, type Grupo } from '../../lib/grupos'
import { useArrastre } from '../../components/useArrastre'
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

  // Se reordenan arrastrando la manija ≡ de cada fila, como los ítems de la lista.
  const { arrastrando, estilo, manija } = useArrastre((desde, hasta) => {
    const gs = grupos.filter((_, j) => j !== desde)
    gs.splice(hasta, 0, grupos[desde])
    void guardarGrupos(gs)
  })

  async function agregarGrupo() {
    const nombre = await pedirTexto({ titulo: 'Nuevo grupo', texto: 'Por ejemplo Verdulería o Limpieza.', boton: 'Agregar' })
    if (!nombre) return
    await guardarGrupos([...grupos, { id: nuevoIdGrupo(), nombre, corto: nombre }])
  }

  return (
    <div className="tarjeta">
      <h3>Grupos de la lista de compras</h3>
      <p className="nota">El orden "Por grupos" de la lista sigue este recorrido del súper. Cambialo arrastrando ≡.</p>
      <ul className="lista">
        {grupos.map((g, i) => (
          <FilaEditable
            key={g.id}
            nombre={g.nombre}
            onRenombrar={() => renombrarGrupo(g)}
            onBorrar={() => borrarGrupo(g)}
            arrastre={grupos.length > 1 ? { arrastrando: arrastrando === i, estilo: estilo(i), manija: manija(i) } : undefined}
          />
        ))}
      </ul>
      <button className="enlace" onClick={agregarGrupo}>
        + Agregar
      </button>
    </div>
  )
}
