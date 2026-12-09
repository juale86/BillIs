import { avisar } from '../lib/avisos'
import { claveMes, nombreMes } from '../lib/calculos'
import { cuotasDeFactura, preguntarSiguientes } from '../lib/facturas'
import { ahora } from '../lib/fecha'
import { db, normalizar, nuevoBase, personaPorNombre, uuid } from '../db/db'
import type { Movimiento } from '../db/types'
import { cambios, historialAlEditar } from '../lib/historial'
import { fmt } from '../lib/money'
import { armarMovimiento, faltaParaGuardar } from '../lib/armarMovimiento'
import { guardarSesion, ultimoPagador } from '../lib/sesion'
import type { PropsForm } from './FormMovimiento'
import type { FormEstado } from './useFormMovimiento'

/**
 * Guarda lo que tiene el formulario: la corrección en la lista, una factura (una cuota por mes),
 * la edición (con las cuotas que siguen) o un movimiento nuevo en la compra en curso.
 * otro: después de guardar deja el formulario listo para otro gasto. pagar: abre Pagar para esa compra.
 */
export async function guardarForm(f: FormEstado, props: PropsForm, otro: boolean, pagar = false) {
  const { esGasto, descripcion, precio, precioCent, pf, setError, carga, setGuardando, yo, nombreYo, tipo, marca, comentario } = f
  const { categoriaId, cant, promo, total, cuotas, moneda, fecha, lugar, ubicacion, metodoPagoId, etiquetas, nroFactura } = f
  const { factura, sesion, nFactura, categorias, movimientos, fechaManual, setSesion, limpiarParaOtro } = f
  const { correccion, onCerrar, editando, prefill, mes, setMes, onGuardadoMov, onPagar } = props
  const falta = faltaParaGuardar({
    esGasto,
    descripcion,
    precio,
    precioCent,
    sinMonto: correccion?.sinMonto,
    faltaTotalPromo: pf.faltaTotal,
  })
  setError(falta ?? '')
  if (falta) return

  // Corrigiendo lo que compró otro: se guarda en la lista (sin esperar a la señal) y su teléfono lo aplica.
  if (correccion) {
    if (cambios(correccion.actual, carga).length) {
      correccion.onGuardar(carga)
      avisar('Corrección guardada')
    }
    return onCerrar()
  }

  setGuardando(true)
  try {
    // Un gasto nuevo queda con el último pagador hasta que se paga la compra.
    let pagadorId = editando?.pagadorId
    if (esGasto && !pagadorId) {
      const ult = ultimoPagador() ?? nombreYo
      const esYo = normalizar(ult) === normalizar(nombreYo)
      pagadorId = esYo && yo ? yo.id : (await personaPorNombre(ult)).id
    }
    const base = editando
      ? { id: editando.id, creadoEn: editando.creadoEn, modificadoEn: ahora(), borradoEn: null }
      : nuevoBase()
    const mov = armarMovimiento(
      { tipo, descripcion, marca, comentario, categoriaId, cantidad: cant, precioCent, promo, total, cuotas, moneda, fecha, lugar, ubicacion, metodoPagoId, etiquetas, nroFactura, factura },
      { base, editando, listaItem: prefill?.listaItem, pagadorId, compraEnCurso: sesion, nuevaCompraId: uuid() },
    )
    const { compraId } = mov
    const enCompra = esGasto && !editando
    // Factura: una por mes, cada una su propia "compra" por pagar, fuera de la compra en curso.
    if (factura) {
      await db.movimientos.bulkPut(cuotasDeFactura(mov, nFactura, yo?.id ?? pagadorId))
      const mesFactura = claveMes(fecha)
      const ver = mes !== undefined && setMes && mesFactura !== mes ? () => setMes(mesFactura) : undefined
      avisar(
        nFactura > 1
          ? `Factura guardada: ${nFactura} cuotas de ${fmt(total, moneda)}, por pagar`
          : `Factura guardada por pagar: ${fmt(total, moneda)}`,
        ver,
        ver && 'Ver',
      )
      return onCerrar()
    }
    // Editando: se guarda lo primero que se cargó y quién hizo el último cambio.
    // Factura en cuotas: lo que cambió se puede llevar también a las cuotas que siguen.
    let siguientes: Movimiento[] = []
    if (editando) {
      mov.historial = historialAlEditar(editando, mov, nombreYo, categorias)
      siguientes = (await preguntarSiguientes(movimientos, editando, mov)).map(([antes, nueva]) => ({
        ...nueva,
        historial: historialAlEditar(antes, nueva, nombreYo, categorias),
      }))
    }
    await db.movimientos.bulkPut([mov, ...siguientes])
    onGuardadoMov?.(mov)
    // En otro mes no se vería en la lista: el aviso lo dice y lleva a ese mes.
    const otroMes = mes !== undefined && setMes && claveMes(fecha) !== mes ? claveMes(fecha) : null
    const verMes = otroMes === null ? undefined : () => setMes!(otroMes)
    const enMes = otroMes === null ? '' : ` en ${nombreMes(otroMes)}`

    if (editando) {
      if (siguientes.length) avisar(`Factura cambiada: ${siguientes.length + 1} cuotas`)
      if (otroMes !== null && claveMes(editando.fecha) !== claveMes(fecha)) avisar(`Movido a ${nombreMes(otroMes)}`, verMes, 'Ver')
      return onCerrar()
    }

    if (enCompra && compraId) {
      const nueva = { compraId, lugar: lugar.trim(), ubicacion, fecha: fechaManual ? fecha : undefined }
      guardarSesion(nueva)
      setSesion({ ...nueva, ultimaActividad: ahora() })
    }
    avisar(`${tipo === 'gasto' ? 'Gasto' : 'Ingreso'} guardado${enMes}: ${fmt(total, moneda)}`, verMes, verMes && 'Ver')
    if (otro) limpiarParaOtro()
    else onCerrar()
    if (pagar && compraId) onPagar?.(compraId)
  } finally {
    setGuardando(false)
  }
}
