import { normalizar } from '../db/db'
import type { Id, Moneda, Movimiento } from '../db/types'

/** Una compra anterior de un producto: cuándo, dónde y a cuánto la unidad. */
interface PrecioPasado {
  id: Id
  fecha: number
  cent: number
  moneda: Moneda
  lugar?: string
  marca?: string
}

/** Las veces que se compró un producto (sin contar el gasto que se está editando), de la más nueva a la más vieja. */
export function preciosDe(movs: Movimiento[], descripcion: string, sinId?: Id): PrecioPasado[] {
  const d = normalizar(descripcion)
  if (!d) return []
  return movs
    .filter((m) => m.tipo === 'gasto' && m.descripcionNorm === d && m.id !== sinId && m.precioUnitCent > 0)
    .sort((a, b) => b.fecha - a.fecha)
    .map((m) => ({ id: m.id, fecha: m.fecha, cent: m.precioUnitCent, moneda: m.moneda, lugar: m.lugar, marca: m.marca }))
}

/**
 * En la moneda de la última compra: la más barata, la más cara y cuánto cambió de la primera a la última
 * (null con una sola compra en esa moneda).
 */
export function resumenPrecios(ps: PrecioPasado[]): { moneda: Moneda; barato: PrecioPasado; caro: PrecioPasado; cambioPct: number | null } | null {
  if (!ps.length) return null
  const moneda = ps[0].moneda
  const mismas = ps.filter((p) => p.moneda === moneda)
  // Con empate, la más reciente (vienen de la más nueva a la más vieja).
  const barato = mismas.reduce((a, p) => (p.cent < a.cent ? p : a))
  const caro = mismas.reduce((a, p) => (p.cent > a.cent ? p : a))
  const primera = mismas[mismas.length - 1]
  const cambioPct = mismas.length > 1 ? Math.round(((mismas[0].cent - primera.cent) / primera.cent) * 100) : null
  return { moneda, barato, caro, cambioPct }
}
