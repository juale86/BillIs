import { describe, expect, it } from 'vitest'
import { convertir, cotizacionesDesde, redondear } from './conversor'

describe('conversor de moneda', () => {
  it('convierte pasando por el dólar', () => {
    const cot = { ARS: 1 / 1450, BRL: 0.18, USD: 1 }
    expect(convertir(1450, 'ARS', 'USD', cot)).toBeCloseTo(1)
    expect(convertir(100, 'BRL', 'ARS', cot)).toBeCloseTo(26100)
  })

  it('sin cotización de alguna de las dos, null', () => {
    expect(convertir(100, 'ARS', 'EUR', { ARS: 0.001, USD: 1 })).toBeNull()
  })

  it('las guardadas pisan las iniciales, pero el dólar siempre vale 1', () => {
    expect(cotizacionesDesde({ ARS: 0.0007, USD: 3 })).toEqual({ ARS: 0.0007, BRL: 0.18, USD: 1 })
  })

  it('redondea a dos decimales, o a cuatro cifras si es menor que uno', () => {
    expect(redondear(1.81234)).toBe(1.81)
    expect(redondear(0.000689655)).toBe(0.0006897)
  })
})
