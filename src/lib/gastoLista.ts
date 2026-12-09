// El gasto y su ítem de la lista de compras: lo que App le avisa a la lista cuando cambia un gasto.
// Firebase pesa: listaCompras se carga recién cuando hace falta.
import type { Correccion, PropsForm } from '../components/FormMovimiento'
import { setAjuste } from '../db/db'
import type { Categoria, Movimiento } from '../db/types'
import { avisar, avisarError } from './avisos'
import { confirmar } from './dialogos'
import { cargaDe, cargaDeItem } from './historial'
import type { ItemLista } from './listas'

const listaCompras = () => import('./listaCompras')
const fallaLista = () => avisarError('No se pudo actualizar la lista de compras')

/** Mantiene el ítem de la lista sincronizado con su gasto. */
export function sincronizarItem(m: Movimiento, categorias: Categoria[], yo: string) {
  if (!m.listaItem) return
  const { listaId, itemId } = m.listaItem
  const gasto = cargaDe(m, categorias)
  listaCompras()
    .then((lc) => lc.comprarItem(listaId, itemId, yo, gasto))
    .catch(fallaLista)
}

/** Se tildó en la lista sin cargar el gasto. */
export function compradoSinGasto(li: NonNullable<Movimiento['listaItem']>, yo: string) {
  listaCompras()
    .then((lc) => lc.comprarItem(li.listaId, li.itemId, yo, null))
    .catch(fallaLista)
}

/** Se borró el gasto: su ítem vuelve a pendiente. */
export function itemAPendiente(m: Movimiento) {
  if (!m.listaItem) return
  const { listaId, itemId } = m.listaItem
  listaCompras()
    .then((lc) => lc.volverAPendiente(listaId, itemId))
    .catch(fallaLista)
}

/** Lo que el formulario de gasto trae cargado al comprar un ítem de la lista. */
export function prefillDeItem(listaId: string, item: ItemLista): NonNullable<PropsForm['prefill']> {
  return {
    descripcion: item.nombre,
    marca: item.marca ?? undefined,
    cantidad: /^\d+$/.test(item.cantidad ?? '') ? Number(item.cantidad) : undefined,
    listaItem: { listaId, itemId: item.id },
    agregadoPor: item.agregadoPor,
  }
}

/** El dueño de la lista corrige lo que compró otro miembro: lo que cargó, lo que ya se corrigió y cómo guardarlo. */
export function correccionDe(listaId: string, item: ItemLista, yo: string): Correccion {
  const actual = cargaDeItem(item)
  const original = item.original ?? actual
  return {
    quien: item.compradoPor ?? 'otra persona',
    actual,
    original,
    corregidoPor: item.corregidoPor ?? null,
    corregidoEn: item.corregidoEn ?? null,
    sinMonto: item.montoCent === null,
    onGuardar: (g) =>
      listaCompras()
        .then((lc) => lc.corregirComprado(listaId, item, g, yo, original))
        .catch(fallaLista),
  }
}

/** Al pagar una compra con ítems de tu lista, la lista se cierra; si quedó algo pendiente, se ofrece una nueva. */
export async function cerrarListaPagada(listaId: string, yo: string) {
  try {
    const lc = await listaCompras()
    const r = await lc.cerrarAlPagar(listaId)
    if (!r) return
    avisar(`Lista "${r.lista.nombre}" cerrada`)
    const n = r.pendientes.length
    if (n && (await confirmar({ titulo: `¿Abrir una lista nueva con los ${n} pendientes?`, texto: 'Con los mismos miembros.', boton: 'Abrir' })))
      await setAjuste('listaId', await lc.nuevaConPendientes(r.lista, r.pendientes, yo))
  } catch {
    fallaLista()
  }
}
