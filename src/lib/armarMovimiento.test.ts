import { describe, expect, it } from 'vitest'
import { mov } from '../test/fabricas'
import { armarMovimiento, faltaParaGuardar, montosDelForm, type CamposForm, type ContextoGuardado } from './armarMovimiento'

const campos = (c: Partial<CamposForm> = {}): CamposForm => ({
  tipo: 'gasto',
  descripcion: '  Leche ',
  marca: ' La Serenísima ',
  comentario: '',
  categoriaId: 'super',
  cantidad: 2,
  precioCent: 50000,
  total: 100000,
  moneda: 'ARS',
  fecha: 1,
  lugar: 'Coto',
  metodoPagoId: 'visa',
  etiquetas: [],
  nroFactura: ' 0001-123 ',
  factura: false,
  ...c,
})

const contexto = (c: Partial<ContextoGuardado> = {}): ContextoGuardado => ({
  base: { id: 'nuevo', creadoEn: 1, modificadoEn: 1, borradoEn: null },
  pagadorId: 'yo',
  compraEnCurso: { compraId: 'enCurso', lugar: 'coto' },
  nuevaCompraId: 'otraCompra',
  ...c,
})

describe('montosDelForm', () => {
  it('la promo descuenta del total y dice cuánto se ahorró', () => {
    const m = montosDelForm({ esGasto: true, precioCent: 1000, cantidad: 3, promo: { tipo: 'nxm', lleva: 3, paga: 2 }, moneda: 'ARS' })
    expect(m).toMatchObject({ contado: 2000, ahorro: 1000, total: 2000 })
  })

  it('editando un gasto con interés de cuotas: mismo precio, mismo total financiado; otro precio, vuelve al contado', () => {
    const editando = mov({ totalCent: 1200, cuotas: { cantidad: 3, precioContadoCent: 1000 } })
    const igual = montosDelForm({ esGasto: true, precioCent: 1000, cantidad: 1, moneda: 'ARS', editando })
    expect(igual).toMatchObject({ total: 1200, cuotas: { cantidad: 3, precioContadoCent: 1000 } })
    const otro = montosDelForm({ esGasto: true, precioCent: 900, cantidad: 1, moneda: 'ARS', editando })
    expect(otro).toMatchObject({ total: 900, cuotas: { cantidad: 3, precioContadoCent: undefined } })
    expect(montosDelForm({ esGasto: true, precioCent: 1000, cantidad: 1, moneda: 'USD', editando }).cuotas).toBeUndefined()
  })
})

describe('faltaParaGuardar', () => {
  const base = { esGasto: true, descripcion: 'Leche', precio: '500', precioCent: 50000, faltaTotalPromo: false }

  it('pide producto, precio y el total de la promo, en ese orden', () => {
    expect(faltaParaGuardar({ ...base, descripcion: ' ', precio: '' })).toBe('Falta el producto')
    expect(faltaParaGuardar({ ...base, esGasto: false, descripcion: '' })).toBe('Falta el concepto')
    expect(faltaParaGuardar({ ...base, precio: '0', precioCent: 0 })).toBe('Falta el precio')
    expect(faltaParaGuardar({ ...base, faltaTotalPromo: true })).toMatch(/promo/)
    expect(faltaParaGuardar(base)).toBeNull()
  })

  it('lo comprado sin gasto se puede corregir sin precio', () => {
    expect(faltaParaGuardar({ ...base, precio: '', precioCent: null, sinMonto: true })).toBeNull()
  })
})

describe('armarMovimiento', () => {
  it('un gasto nuevo entra en la compra en curso, sin método (se elige al pagar) y con todo como tu parte', () => {
    const m = armarMovimiento(campos(), contexto())
    expect(m).toMatchObject({
      id: 'nuevo',
      descripcion: 'Leche',
      descripcionNorm: 'leche',
      marca: 'La Serenísima',
      compraId: 'enCurso',
      metodoPagoId: undefined,
      pagadorId: 'yo',
      parte: { modo: 'todo' },
      miParteCent: 100000,
      nroFactura: undefined,
    })
  })

  it('un gasto en otro lugar empieza otra compra', () => {
    expect(armarMovimiento(campos({ lugar: 'Día' }), contexto()).compraId).toBe('otraCompra')
  })

  it('editando conserva la compra, el método, la parte y lo que vino de la lista o de la factura', () => {
    const editando = mov({
      compraId: 'vieja',
      parte: { modo: 'mitad' },
      contraparteId: 'ana',
      listaItem: { listaId: 'l', itemId: 'i' },
      factura: { serieId: 's', cuota: 1, de: 3 },
      porPagar: true,
    })
    const m = armarMovimiento(campos({ lugar: 'Día' }), contexto({ editando, base: editando }))
    expect(m).toMatchObject({
      id: editando.id,
      compraId: 'vieja',
      metodoPagoId: 'visa',
      parte: { modo: 'mitad' },
      miParteCent: 50000,
      contraparteId: 'ana',
      listaItem: { listaId: 'l', itemId: 'i' },
      factura: editando.factura,
      porPagar: true,
      nroFactura: '0001-123',
    })
  })

  it('un ingreso no lleva marca, promo, cuotas, parte ni compra', () => {
    const m = armarMovimiento(
      campos({ tipo: 'ingreso', promo: { tipo: 'nxm', lleva: 3, paga: 2 }, cuotas: { cantidad: 3 } }),
      contexto({ pagadorId: undefined }),
    )
    expect(m).toMatchObject({ cantidad: 1, marca: undefined, promo: undefined, cuotas: undefined, parte: undefined, compraId: undefined })
  })
})
