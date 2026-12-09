import { useEffect } from 'react'
import { setAjuste } from '../../db/db'
import { avisar } from '../../lib/avisos'
import { confirmar } from '../../lib/dialogos'
import { cerrarLista, nuevaConPendientes } from '../../lib/listaCompras'
import type { ItemLista, Lista } from '../../lib/listas'

const inicioDeHoy = () => new Date(new Date().toDateString()).getTime()

/**
 * Otro día, otra lista: si ya hubo compras en un día anterior, al dueño se le ofrece (una vez por día)
 * cerrarla y empezar una nueva con los pendientes.
 */
export function useListaDelDia(params: { lista: Lista; items: ItemLista[]; cargando: boolean; dueno: boolean; yo: string }) {
  const { lista, items, cargando, dueno, yo } = params
  const deOtroDia = !cargando && !lista.cerrada && dueno && items.some((it) => it.comprado && it.modificadoEn < inicioDeHoy())
  useEffect(() => {
    if (!deOtroDia) return
    const clave = `billis.nuevaListaPreguntada.${lista.id}`
    const hoy = new Date().toDateString()
    try {
      if (localStorage.getItem(clave) === hoy) return
    } catch {
      /* sin almacenamiento: se pregunta igual */
    }
    const t = setTimeout(async () => {
      // Se anota recién al preguntar: si la pantalla se cerró antes, se vuelve a ofrecer.
      try {
        localStorage.setItem(clave, hoy)
      } catch {
        /* idem */
      }
      const n = items.filter((it) => !it.comprado).length
      const ok = await confirmar({
        titulo: '¿Empezar una lista nueva?',
        texto: `"${lista.nombre}" tiene compras de otro día.${n ? ` La nueva arranca con los ${n} pendientes.` : ''}`,
        boton: 'Empezar',
      })
      if (!ok) return
      await cerrarLista(lista)
      await setAjuste('listaId', await nuevaConPendientes(lista, items.filter((it) => !it.comprado), yo))
      avisar('Lista nueva para hoy')
    }, 300)
    return () => clearTimeout(t)
    // Solo cuando se cumple la condición; items y lista se leen en ese momento.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deOtroDia, lista.id])
}
