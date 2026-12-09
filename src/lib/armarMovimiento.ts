import { normalizar } from '../db/db'
import type { Base, Cuotas, Id, Moneda, Movimiento, Parte, Promo, TipoMovimiento, Ubicacion } from '../db/types'
import { miParte, totalConPromo } from './promo'

/**
 * Lo que guarda el formulario de gasto o ingreso, sin React ni base: de lo escrito al Movimiento.
 * El formulario pregunta (pagador, cuotas siguientes) y guarda; acá solo se decide qué queda.
 */

/** Precio, total y cuotas en vivo. Editando un gasto con interés de cuotas: si el precio no cambió, queda el total financiado. */
export function montosDelForm(o: {
  esGasto: boolean
  precioCent: number | null
  cantidad: number
  promo?: Promo
  moneda: Moneda
  editando?: Movimiento
}) {
  const precio = o.precioCent ?? 0
  const contado = o.esGasto ? totalConPromo(precio, o.cantidad, o.promo) : precio
  const ahorro = o.esGasto && o.promo ? precio * o.cantidad - contado : 0
  const cuotasPrev = o.esGasto && o.moneda === 'ARS' ? o.editando?.cuotas : undefined
  const conInteres = !!cuotasPrev?.precioContadoCent && cuotasPrev.precioContadoCent === contado
  const total = conInteres ? o.editando!.totalCent : contado
  const cuotas: Cuotas | undefined = cuotasPrev && {
    cantidad: cuotasPrev.cantidad,
    precioContadoCent: conInteres ? contado : undefined,
  }
  return { contado, ahorro, total, cuotas }
}

/** Qué falta para poder guardar, o null si está todo. */
export function faltaParaGuardar(o: {
  esGasto: boolean
  descripcion: string
  precio: string
  precioCent: number | null
  /** El dueño corrige algo que se marcó comprado sin gasto: puede quedar sin precio. */
  sinMonto?: boolean
  faltaTotalPromo: boolean
}): string | null {
  if (!o.descripcion.trim()) return o.esGasto ? 'Falta el producto' : 'Falta el concepto'
  const sinPrecioOk = o.sinMonto && !o.precio.trim()
  if (!sinPrecioOk && (o.precioCent === null || o.precioCent <= 0)) return o.esGasto ? 'Falta el precio' : 'Falta el monto'
  if (o.faltaTotalPromo) return 'Escribí el total que pagaste con la promo'
  return null
}

/** Un gasto en otro lugar que el de la compra en curso empieza otra compra. */
export const esOtroLugar = (lugarCompra: string, lugar: string) => !!lugarCompra && normalizar(lugarCompra) !== normalizar(lugar)

/** Lo escrito en el formulario. */
export interface CamposForm {
  tipo: TipoMovimiento
  descripcion: string
  marca: string
  comentario: string
  categoriaId: Id | ''
  cantidad: number
  precioCent: number | null
  promo?: Promo
  total: number
  cuotas?: Cuotas
  moneda: Moneda
  fecha: number
  lugar: string
  ubicacion?: Ubicacion
  metodoPagoId: Id | ''
  etiquetas: string[]
  nroFactura: string
  /** Se guarda como factura (gasto nuevo a mano). */
  factura: boolean
}

/** Lo que no se escribe: qué se edita, de dónde vino y la compra en curso. */
export interface ContextoGuardado {
  /** Id y fechas: las del movimiento editado o nuevos. */
  base: Base
  editando?: Movimiento
  /** Ítem de la lista de compras de donde se abrió. */
  listaItem?: Movimiento['listaItem']
  pagadorId?: Id
  compraEnCurso: { compraId: Id; lugar: string }
  /** Id para una compra nueva, si el gasto es en otro lugar. */
  nuevaCompraId: Id
}

export function armarMovimiento(f: CamposForm, c: ContextoGuardado): Movimiento {
  const esGasto = f.tipo === 'gasto'
  const { editando } = c
  // Todo gasto nuevo es parte de la compra en curso (o de una nueva, si es en otro lugar):
  // método, cuotas, pagador y tu parte se eligen al "Pagar".
  const enCompra = esGasto && !editando
  const compraId = enCompra
    ? esOtroLugar(c.compraEnCurso.lugar, f.lugar)
      ? c.nuevaCompraId
      : c.compraEnCurso.compraId
    : esGasto
      ? editando?.compraId
      : undefined
  const parte: Parte = editando?.parte ?? { modo: 'todo' }
  const nro = f.nroFactura.trim()
  return {
    ...c.base,
    tipo: f.tipo,
    descripcion: f.descripcion.trim(),
    descripcionNorm: normalizar(f.descripcion),
    marca: (esGasto && f.marca.trim()) || undefined,
    comentario: f.comentario.trim() || undefined,
    categoriaId: f.categoriaId || undefined,
    cantidad: esGasto ? f.cantidad : 1,
    precioUnitCent: f.precioCent ?? 0,
    promo: esGasto ? f.promo : undefined,
    totalCent: f.total,
    moneda: f.moneda,
    fecha: f.fecha,
    lugar: f.lugar.trim() || undefined,
    ubicacion: esGasto ? f.ubicacion : undefined,
    metodoPagoId: enCompra ? undefined : f.metodoPagoId || undefined,
    pagadorId: c.pagadorId,
    contraparteId: esGasto ? editando?.contraparteId : undefined,
    parte: esGasto ? parte : undefined,
    miParteCent: esGasto ? miParte(f.total, parte) : undefined,
    cuotas: esGasto ? f.cuotas : undefined,
    compraId,
    listaItem: editando?.listaItem ?? c.listaItem,
    factura: editando?.factura,
    nroFactura: (f.factura || editando?.factura) && nro ? nro : undefined,
    porPagar: editando?.porPagar,
    etiquetas: f.etiquetas.length ? f.etiquetas : undefined,
  }
}
