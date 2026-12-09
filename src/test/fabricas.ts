import { normalizar } from '../db/db'
import type { Categoria, MetodoPago, Movimiento, Persona } from '../db/types'

let n = 0
const id = (p: string) => `${p}${++n}`

/** Un gasto de $1.000 con lo mínimo; se pisan los campos que importan en cada test. */
export function mov(c: Partial<Movimiento> = {}): Movimiento {
  const descripcion = c.descripcion ?? 'Leche'
  return {
    id: id('m'),
    creadoEn: 0,
    modificadoEn: 0,
    tipo: 'gasto',
    descripcion,
    descripcionNorm: normalizar(descripcion),
    cantidad: 1,
    precioUnitCent: c.totalCent ?? 100000,
    totalCent: 100000,
    moneda: 'ARS',
    fecha: new Date(2026, 10, 15, 12).getTime(),
    ...c,
  }
}

export const persona = (nombre: string, esYo = false): Persona => ({ id: id('p'), creadoEn: 0, modificadoEn: 0, nombre, esYo })

export const metodo = (nombre: string, c: Partial<MetodoPago> = {}): MetodoPago => ({ id: id('mp'), creadoEn: 0, modificadoEn: 0, nombre, ...c })

export const categoria = (nombre: string, tipo: Categoria['tipo'] = 'gasto'): Categoria => ({ id: id('c'), creadoEn: 0, modificadoEn: 0, nombre, tipo })

/** Fecha local: dia(2026, 11, 15) es el 15 de noviembre de 2026 (mes de 1 a 12, como se lee). */
export const dia = (a: number, m: number, d: number, h = 12, min = 0) => new Date(a, m - 1, d, h, min).getTime()

/** Los montos de Intl traen espacio duro entre el signo y el número. */
export const plano = (s: string) => s.replace(/\s/g, ' ')

/** Vacía todas las tablas de la base local (fake-indexeddb), para que cada test arranque limpio. */
export async function vaciarBase() {
  const { db, TABLAS } = await import('../db/db')
  await Promise.all(TABLAS.map((t) => db.table(t).clear()))
}

/** Para las pantallas (navegador de verdad): base vacía con la primera apertura hecha y sin compra en curso. */
export async function baseNueva() {
  const { inicializar } = await import('../db/db')
  await vaciarBase()
  localStorage.clear()
  await inicializar('Juan')
}

/** Los movimientos guardados, sin los borrados, del más viejo al más nuevo. */
export async function guardados() {
  const { db } = await import('../db/db')
  return (await db.movimientos.toArray()).filter((m) => !m.borradoEn).sort((a, b) => a.fecha - b.fecha)
}
