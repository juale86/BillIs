import { describe, expect, it } from 'vitest'
import type { Movimiento } from '../db/types'
import { dia, mov } from '../test/fabricas'
import { copiarASiguientes, cuotasDeFactura, cuotasSiguientes } from './facturas'

/** Una factura de `de` cuotas que vencen el `d` de cada mes desde enero de 2027. */
function serie(de: number, d = 10, c: Partial<Movimiento> = {}) {
  return Array.from({ length: de }, (_, i) =>
    mov({ descripcion: 'Plan AFIP', fecha: dia(2027, i + 1, d), factura: { serieId: 's1', cuota: i + 1, de }, porPagar: true, ...c }),
  )
}

describe('cuotasDeFactura', () => {
  it('una por mes, cada una por pagar y en su propia compra, todas de la misma factura', () => {
    const cuotas = cuotasDeFactura(mov({ fecha: dia(2027, 1, 31), compraId: 'enCurso', metodoPagoId: 'visa' }), 3, 'yo')
    expect(cuotas.map((c) => new Date(c.fecha).getDate())).toEqual([31, 28, 31])
    expect(cuotas.map((c) => c.factura!.cuota)).toEqual([1, 2, 3])
    expect(new Set(cuotas.map((c) => c.factura!.serieId)).size).toBe(1)
    expect(new Set(cuotas.map((c) => c.id)).size).toBe(3)
    expect(cuotas.some((c) => c.compraId === 'enCurso' || c.metodoPagoId)).toBe(false)
    expect(cuotas.every((c) => c.porPagar && c.pagadorId === 'yo')).toBe(true)
  })
})

describe('cuotasSiguientes', () => {
  it('trae solo las que siguen de la misma factura, sin las borradas y en orden', () => {
    const [c1, c2, c3, c4] = serie(4)
    c3.borradoEn = 1
    const otra = mov({ factura: { serieId: 's2', cuota: 3, de: 3 } })
    expect(cuotasSiguientes([c4, otra, c3, c2, c1], c2).map((m) => m.factura!.cuota)).toEqual([4])
  })
})

describe('copiarASiguientes', () => {
  it('lleva solo lo que cambió: no pisa el monto que se había corregido en otra cuota', () => {
    const [c1, c2, c3] = serie(3)
    c3.totalCent = 150000
    const editada = { ...c1, descripcion: 'Plan AFIP 2027', nroFactura: '0001-123' }
    const [n2, n3] = copiarASiguientes(c1, editada, [c2, c3])
    expect([n2.descripcion, n2.nroFactura, n2.totalCent]).toEqual(['Plan AFIP 2027', '0001-123', 100000])
    expect([n3.descripcion, n3.totalCent]).toEqual(['Plan AFIP 2027', 150000])
  })

  it('si cambia el monto, recalcula tu parte de cada cuota', () => {
    const [c1, c2] = serie(2, 10, { parte: { modo: 'mitad' }, miParteCent: 50000 })
    const [n2] = copiarASiguientes(c1, { ...c1, totalCent: 300000 }, [c2])
    expect([n2.totalCent, n2.miParteCent]).toEqual([300000, 150000])
  })

  it('si cambia el vencimiento, cada cuota pasa al mismo día de su mes (o al último si es más corto)', () => {
    const [c1, c2, c3] = serie(3)
    const [n2, n3] = copiarASiguientes(c1, { ...c1, fecha: dia(2027, 1, 31) }, [c2, c3])
    expect([n2.fecha, n3.fecha]).toEqual([dia(2027, 2, 28), dia(2027, 3, 31)])
  })
})
