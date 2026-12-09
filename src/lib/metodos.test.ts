import { describe, expect, it } from 'vitest'
import { metodo, persona } from '../test/fabricas'
import { aceptaCuotas, nombreMetodo, porTipo, tipoDe, titularOtro } from './metodos'

describe('tipoDe', () => {
  it('usa el tipo guardado', () => {
    expect(tipoDe(metodo('Visa', { tipo: 'debito' }))).toBe('debito')
  })

  it('en los métodos viejos lo deduce del nombre', () => {
    expect(tipoDe(metodo('Visa Galicia'))).toBe('credito')
    expect(tipoDe(metodo('Débito Santander'))).toBe('debito')
    expect(tipoDe(metodo('Efectivo'))).toBe('efectivo')
    expect(tipoDe(metodo('Transferencia'))).toBe('transferencia')
    expect(tipoDe(metodo('Mercado Pago'))).toBe('billetera')
  })
})

describe('tarjetas', () => {
  const yo = persona('Juan', true)
  const ana = persona('Ana')

  it('solo la de crédito acepta cuotas', () => {
    expect(aceptaCuotas(metodo('Visa', { tipo: 'credito' }))).toBe(true)
    expect(aceptaCuotas(metodo('Débito', { tipo: 'debito' }))).toBe(false)
    expect(aceptaCuotas(undefined)).toBe(false)
  })

  it('la tarjeta de otra persona se nombra con su titular', () => {
    const visa = metodo('Visa Galicia', { tipo: 'credito', titularId: ana.id })
    expect(nombreMetodo(visa, [yo, ana], yo.id)).toBe('Visa Galicia (Ana)')
  })

  it('tu tarjeta o un método sin titular no lo repite', () => {
    const tuya = metodo('Visa', { tipo: 'credito', titularId: yo.id })
    const mp = metodo('Mercado Pago', { tipo: 'billetera', titularId: ana.id })
    expect(titularOtro(tuya, [yo, ana], yo.id)).toBeUndefined()
    expect(titularOtro(mp, [yo, ana], yo.id)).toBeUndefined()
  })
})

describe('porTipo', () => {
  it('ordena efectivo, billeteras, débito, crédito y transferencia; dentro del tipo, por antigüedad', () => {
    const ms = [
      metodo('Transferencia', { tipo: 'transferencia' }),
      metodo('Visa', { tipo: 'credito' }),
      metodo('Arq', { tipo: 'billetera', creadoEn: 2 }),
      metodo('Mercado Pago', { tipo: 'billetera', creadoEn: 1 }),
      metodo('Efectivo', { tipo: 'efectivo' }),
    ]
    expect(ms.sort(porTipo).map((m) => m.nombre)).toEqual(['Efectivo', 'Mercado Pago', 'Arq', 'Visa', 'Transferencia'])
  })
})
