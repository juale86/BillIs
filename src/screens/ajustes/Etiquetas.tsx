import { IconoPin } from '../../components/IconoPin'
import { getAjuste, setAjuste } from '../../db/db'
import { avisar } from '../../lib/avisos'
import type { Datos } from '../../lib/datos'
import { confirmar, pedirTexto } from '../../lib/dialogos'
import { CLAVE_ETIQUETAS, CLAVE_FIJA, cambiarEtiqueta, limpiarEtiqueta, mismaEtiqueta, sinRepetidas, tieneEtiqueta } from '../../lib/etiquetas'

async function nuevaEtiqueta() {
  const e = limpiarEtiqueta(
    (await pedirTexto({ titulo: 'Nueva etiqueta', texto: 'Por ejemplo Brasil, para un viaje, u Obra.', boton: 'Crear' })) ?? '',
  )
  if (!e) return
  await setAjuste(CLAVE_ETIQUETAS, sinRepetidas([...(await getAjuste<string[]>(CLAVE_ETIQUETAS, [])), e]))
}

async function renombrarEtiqueta(e: string) {
  const n = limpiarEtiqueta((await pedirTexto({ titulo: `Renombrar "${e}"`, valor: e, boton: 'Renombrar' })) ?? '')
  if (!n || n === e) return
  await cambiarEtiqueta(e, n)
  avisar(`Renombraste "${e}" a "${n}"`)
}

/** Las etiquetas: crear, renombrar, borrar y fijar la que se pone sola en cada gasto nuevo. */
export function Etiquetas({ datos }: { datos: Pick<Datos, 'etiquetas' | 'etiquetaFija' | 'movimientos'> }) {
  const { etiquetas, etiquetaFija, movimientos } = datos

  async function borrarEtiqueta(e: string) {
    const n = movimientos.filter((m) => tieneEtiqueta(m, e)).length
    const ok = await confirmar({
      titulo: `¿Borrar la etiqueta "${e}"?`,
      texto: n ? `Se saca de ${n} ${n === 1 ? 'movimiento' : 'movimientos'}; los movimientos quedan.` : undefined,
      boton: 'Borrar',
      peligro: true,
    })
    if (!ok) return
    await cambiarEtiqueta(e, null)
    avisar(`Borraste la etiqueta "${e}"`)
  }

  return (
    <div className="tarjeta">
      <h3>Etiquetas</h3>
      <p className="nota">
        Para juntar gastos, por ejemplo los de un viaje. La fija se pone sola en cada gasto nuevo hasta que la sacás.
      </p>
      <ul className="lista">
        {etiquetas.map((e) => {
          const fija = !!etiquetaFija && mismaEtiqueta(etiquetaFija, e)
          return (
            <li key={e} className="item-ajuste">
              <span>{e}</span>
              <button
                className="icono chico-icono fijar"
                aria-label={fija ? `Dejar de fijar ${e}` : `Fijar ${e} en cada gasto nuevo`}
                aria-pressed={fija}
                onClick={() => setAjuste(CLAVE_FIJA, fija ? null : e)}
              >
                <IconoPin />
              </button>
              <button className="enlace" onClick={() => renombrarEtiqueta(e)}>
                Renombrar
              </button>
              <button className="enlace peligro" onClick={() => borrarEtiqueta(e)}>
                Borrar
              </button>
            </li>
          )
        })}
      </ul>
      <button className="enlace" onClick={nuevaEtiqueta}>
        + Agregar
      </button>
    </div>
  )
}
