import { nuevoBase, uuid } from '../db/db'
import type { Id, Movimiento } from '../db/types'
import { sumarMeses } from './calculos'
import { confirmar } from './dialogos'
import { miParte } from './promo'

/**
 * Una factura nueva en n cuotas: una por mes desde el primer vencimiento, cada una por pagar y en su
 * propia "compra" (fuera de la compra en curso), todas de la misma serie.
 */
export function cuotasDeFactura(mov: Movimiento, n: number, pagadorId: Id | undefined): Movimiento[] {
  const serieId = uuid()
  return Array.from({ length: n }, (_, i) => ({
    ...mov,
    ...nuevoBase(),
    fecha: sumarMeses(mov.fecha, i),
    compraId: uuid(),
    metodoPagoId: undefined,
    pagadorId,
    porPagar: true,
    factura: { serieId, cuota: i + 1, de: n },
  }))
}

/** Las cuotas de la misma factura que vienen después de esta (sin las borradas), en orden. */
export function cuotasSiguientes(movs: Movimiento[], m: Movimiento): Movimiento[] {
  const f = m.factura
  if (!f) return []
  return movs
    .filter((x) => !x.borradoEn && x.factura?.serieId === f.serieId && x.factura.cuota > f.cuota)
    .sort((a, b) => a.factura!.cuota - b.factura!.cuota)
}

/** Lo que se copia a las cuotas siguientes si cambió. Método, pagador y tu parte son de cada pago. */
const COPIABLES = [
  'descripcion',
  'descripcionNorm',
  'marca',
  'comentario',
  'categoriaId',
  'cantidad',
  'precioUnitCent',
  'promo',
  'totalCent',
  'moneda',
  'lugar',
  'ubicacion',
  'etiquetas',
  'nroFactura',
] as const satisfies readonly (keyof Movimiento)[]

const igual = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** Si editar esta cuota cambió algo que se puede llevar a las siguientes (contenido o vencimiento). */
function cambioCopiable(antes: Movimiento, despues: Movimiento): boolean {
  return antes.fecha !== despues.fecha || COPIABLES.some((k) => !igual(antes[k], despues[k]))
}

/**
 * Lleva a las cuotas siguientes solo lo que cambió al editar una: así no pisa lo que se había
 * corregido a mano en otra cuota. Si cambió el vencimiento, cada una se corre al mismo día de su mes.
 */
export function copiarASiguientes(antes: Movimiento, despues: Movimiento, siguientes: Movimiento[], ahora = Date.now()): Movimiento[] {
  const cambiados = COPIABLES.filter((k) => !igual(antes[k], despues[k]))
  const movioFecha = antes.fecha !== despues.fecha
  return siguientes.map((s) => {
    const nuevo: Movimiento = { ...s, modificadoEn: ahora }
    for (const k of cambiados) (nuevo as unknown as Record<string, unknown>)[k] = despues[k]
    if (cambiados.includes('totalCent') && s.parte) nuevo.miParteCent = miParte(despues.totalCent, s.parte)
    if (movioFecha) nuevo.fecha = sumarMeses(despues.fecha, s.factura!.cuota - despues.factura!.cuota)
    return nuevo
  })
}

/**
 * Al editar una cuota: si cambió algo que se puede llevar a las que siguen, pregunta si cambiarlas
 * también. Devuelve cada cuota siguiente con su versión nueva ([antes, después]); vacío si no hay o si eligió "Solo esta".
 */
export async function preguntarSiguientes(movs: Movimiento[], antes: Movimiento, despues: Movimiento): Promise<[Movimiento, Movimiento][]> {
  const quedan = cuotasSiguientes(movs, antes)
  if (!quedan.length || !cambioCopiable(antes, despues)) return []
  const de = antes.factura!.de
  const desde = quedan[0].factura!.cuota
  const hasta = quedan.at(-1)!.factura!.cuota
  const todas = await confirmar({
    titulo: '¿Cambiar también las cuotas que siguen?',
    texto: desde === hasta ? `La cuota ${desde} de ${de}.` : `Las cuotas ${desde} a ${hasta} de ${de}.`,
    boton: 'Esta y las siguientes',
    cancelar: 'Solo esta',
  })
  if (!todas) return []
  const nuevas = copiarASiguientes(antes, despues, quedan)
  return quedan.map((q, i) => [q, nuevas[i]])
}
