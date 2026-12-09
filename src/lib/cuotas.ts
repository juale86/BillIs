import type { Cuotas, Movimiento } from '../db/types'
import { parseMonto } from './money'

/** Lo que vale un gasto sin el interés de las cuotas (el precio del ticket). */
export const contadoDe = (g: Movimiento) => g.cuotas?.precioContadoCent ?? g.totalCent

/** Total de contado de varios gastos. */
export const contadoTotal = (gastos: Movimiento[]) => gastos.reduce((t, g) => t + contadoDe(g), 0)

/**
 * Total y cuotas de cada gasto al pagar una compra en `n` cuotas por `financiadoCent` en total (null: sin interés).
 * El interés se reparte según lo que vale cada producto; los centavos sueltos van al último.
 * Con una cuota, o sin interés, cada gasto vuelve a su precio de contado.
 */
export function conInteres(
  gastos: Movimiento[],
  n: number,
  financiadoCent: number | null,
): { totalCent: number; cuotas: Cuotas | undefined }[] {
  const contado = contadoTotal(gastos)
  const hayInteres = n > 1 && !!financiadoCent && financiadoCent > 0 && contado > 0 && financiadoCent !== contado
  if (!hayInteres) return gastos.map((g) => ({ totalCent: contadoDe(g), cuotas: n > 1 ? { cantidad: n } : undefined }))
  let resto = financiadoCent
  return gastos.map((g, i) => {
    const c = contadoDe(g)
    const total = i === gastos.length - 1 ? resto : Math.round((c * financiadoCent) / contado)
    resto -= total
    return { totalCent: total, cuotas: { cantidad: n, precioContadoCent: c } }
  })
}

/** Lo escrito en uno de los dos campos: el otro se calcula. */
export interface Interes {
  campo: 'total' | 'cuota'
  texto: string
}

/** Total financiado que sale de lo escrito (null: no se escribió nada y las cuotas van sin interés). */
export function financiadoDe(i: Interes, n: number): number | null {
  const c = parseMonto(i.texto)
  if (!c) return null
  return i.campo === 'total' ? c : c * n
}
