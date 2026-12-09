import { normalizar } from '../db/db'
import type { Movimiento } from '../db/types'
import { claveCompra, claveMes, parteDe } from './calculos'
import { enPeriodo, filtrarMovs, hayFiltrosMov, PERIODOS, type FiltrosMov } from './filtrosMov'
import { sugerirGrupo, type Grupo } from './grupos'
import type { ItemLista } from './listas'
import { fmt } from './money'
import type { OrdenLista } from './orden'

// El armado de la pantalla Movimientos, sin React: qué se ve, cómo se agrupa y cuánto suma.

type Moneda = Movimiento['moneda']

/** Montos por moneda en un texto: "$ 1.000,00 + US$ 5,00". */
const textoMontos = (t: Map<Moneda, number>) => [...t].map(([mon, c]) => fmt(c, mon)).join(' + ')
const sumar = (t: Map<Moneda, number>, mon: Moneda, c: number) => t.set(mon, (t.get(mon) ?? 0) + c)

/**
 * Lo que se ve, del más nuevo al más viejo. Sin filtros, el mes elegido;
 * con filtros, todo el período elegido (por defecto, el último año).
 */
export function movsVisibles(movs: Movimiento[], filtros: FiltrosMov, mes: number, hoy: number, yoId?: string): Movimiento[] {
  const filtrando = hayFiltrosMov(filtros)
  return filtrarMovs(movs, filtros, yoId)
    .filter((m) => (filtrando ? enPeriodo(claveMes(m.fecha), filtros.periodo, mes, hoy) : claveMes(m.fecha) === mes))
    .sort((a, b) => b.fecha - a.fecha)
}

interface DiaMovs {
  dia: string
  /** Una compra (los gastos con la misma clave) o un movimiento suelto. */
  grupos: Movimiento[][]
}

/** Días → grupos → movimientos. Espera los movimientos ya ordenados (movsVisibles). */
export function agruparPorDia(movs: Movimiento[]): DiaMovs[] {
  const res: DiaMovs[] = []
  for (const m of movs) {
    const dia = new Date(m.fecha).toDateString()
    let d = res.at(-1)
    if (!d || d.dia !== dia) res.push((d = { dia, grupos: [] }))
    const g = m.tipo === 'gasto' ? d.grupos.find((x) => x[0].tipo === 'gasto' && claveCompra(x[0]) === claveCompra(m)) : undefined
    if (g) g.push(m)
    else d.grupos.push([m])
  }
  return res
}

/** "3 resultados en el último año, gastaste $ 1.000,00 (tu parte), cobraste $ 500,00". */
export function resumenBusqueda(movs: Movimiento[], periodo: FiltrosMov['periodo']): string {
  const gastos = new Map<Moneda, number>()
  const ingresos = new Map<Moneda, number>()
  for (const m of movs) {
    if (m.tipo === 'gasto') sumar(gastos, m.moneda, parteDe(m))
    if (m.tipo === 'ingreso') sumar(ingresos, m.moneda, m.totalCent)
  }
  const enDonde = PERIODOS.find((p) => p.id === periodo)?.texto ?? ''
  const n = movs.length
  const partes = [`${n} ${n === 1 ? 'resultado' : 'resultados'} ${enDonde}`, `gastaste ${gastos.size ? textoMontos(gastos) : fmt(0)} (tu parte)`]
  if (ingresos.size) partes.push(`cobraste ${textoMontos(ingresos)}`)
  return partes.join(', ')
}

/**
 * Lo que otros compraron, repartido entre tus compras por la lista: va a tu compra con esa lista.
 * Si usaste la lista en más de una compra, a la más cercana en el tiempo. Lo que compraste vos no se repite.
 */
export function repartirAjenos(movs: Movimiento[], itemsPorLista: Record<string, ItemLista[]>): Map<string, ItemLista[]> {
  const compras = new Map<string, { clave: string; desde: number; hasta: number }[]>()
  const mios = new Set<string>()
  for (const m of movs) {
    if (!m.listaItem) continue
    mios.add(m.listaItem.itemId)
    const delaLista = compras.get(m.listaItem.listaId) ?? []
    compras.set(m.listaItem.listaId, delaLista)
    const clave = claveCompra(m)
    const c = delaLista.find((x) => x.clave === clave)
    if (c) {
      c.desde = Math.min(c.desde, m.fecha)
      c.hasta = Math.max(c.hasta, m.fecha)
    } else delaLista.push({ clave, desde: m.fecha, hasta: m.fecha })
  }
  const res = new Map<string, ItemLista[]>()
  for (const [listaId, items] of Object.entries(itemsPorLista)) {
    const candidatas = compras.get(listaId) ?? []
    for (const it of items) {
      if (mios.has(it.id) || candidatas.length === 0) continue
      const t = it.modificadoEn
      const lejos = (c: { desde: number; hasta: number }) => (t < c.desde ? c.desde - t : t > c.hasta ? t - c.hasta : 0)
      const c = candidatas.reduce((a, b) => (lejos(b) < lejos(a) ? b : a))
      res.set(c.clave, [...(res.get(c.clave) ?? []), it])
    }
  }
  return res
}

/**
 * Los montos de una compra: el total de tus gastos, el real (más lo que pagaron los demás por sus ítems)
 * y tu parte, solo si es distinta del total.
 */
export function montosCompra(g: Movimiento[], ajenos: ItemLista[]): { total: string; real: string; mia: string | null } {
  const total = new Map<Moneda, number>()
  const mia = new Map<Moneda, number>()
  for (const m of g) {
    sumar(total, m.moneda, m.totalCent)
    sumar(mia, m.moneda, parteDe(m))
  }
  const distinta = [...total].some(([mon, c]) => mia.get(mon) !== c)
  const real = new Map(total)
  for (const it of ajenos) if (it.montoCent !== null) sumar(real, it.moneda ?? 'ARS', it.montoCent)
  return { total: textoMontos(total), real: textoMontos(real), mia: distinta ? textoMontos(mia) : null }
}

/** Un renglón de una compra: un gasto tuyo o algo que compró otro miembro de la lista (solo para ver). */
export interface Renglon {
  id: string
  nombre: string
  marca: string
  /** Cuándo se cargó o se compró, para el orden manual. */
  t: number
  mov?: Movimiento
  ajeno?: ItemLista
}

/** Los renglones de una compra, lo último arriba. */
export const renglonesDe = (g: Movimiento[], ajenos: ItemLista[]): Renglon[] =>
  [
    ...g.map((m) => ({ id: m.id, nombre: m.descripcion, marca: m.marca ?? '', t: m.fecha, mov: m })),
    ...ajenos.map((it) => ({ id: `otro-${it.id}`, nombre: it.nombre, marca: it.marca ?? '', t: it.modificadoEn, ajeno: it })),
  ].sort((a, b) => b.t - a.t)

/** Los renglones filtrados por la lupa de la compra y en su orden, en secciones (una sola salvo "por grupos"). */
export function seccionesDe(
  renglones: Renglon[],
  texto: string,
  orden: OrdenLista,
  grupos: Grupo[],
  aprendidos: Record<string, string>,
): { titulo: string | null; items: Renglon[] }[] {
  const q = normalizar(texto)
  const vistos = q ? renglones.filter((r) => normalizar(`${r.nombre} ${r.marca}`).includes(q)) : renglones
  // Manual: como se fueron cargando, lo último arriba.
  if (orden === 'manual') return [{ titulo: null, items: vistos }]
  const az = [...vistos].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  if (orden === 'alfabetico') return [{ titulo: null, items: az }]
  // El grupo que eligió quien lo compró en la lista manda; si no, el sugerido.
  const grupoDe = (r: Renglon) =>
    (r.ajeno?.grupo && grupos.some((x) => x.id === r.ajeno!.grupo) ? r.ajeno.grupo : null) ??
    sugerirGrupo(r.nombre, r.marca, aprendidos, [], grupos)
  const secciones = grupos.map((gr) => ({ titulo: gr.nombre, items: az.filter((r) => grupoDe(r) === gr.id) }))
  secciones.push({ titulo: 'Sin grupo', items: az.filter((r) => !grupoDe(r)) })
  return secciones.filter((x) => x.items.length > 0)
}
