import { describe, expect, it } from 'vitest'
import { plano } from '../test/fabricas'
import { nombreMonedas, simbolo } from './monedas'
import { conMiles, fmt, montoAInput, parseMonto } from './money'

describe('fmt', () => {
  it('escribe pesos con puntos de miles y coma decimal', () => {
    expect(plano(fmt(125000050))).toBe('$ 1.250.000,50')
  })

  it('usa US$ y R$ para dólares y reales', () => {
    expect(plano(fmt(50000, 'USD'))).toBe('US$ 500,00')
    expect(plano(fmt(1990, 'BRL'))).toBe('R$ 19,90')
  })

  it('una moneda agregada usa su signo (€), o el código si el signo es un "$" que se confunde con el peso', () => {
    expect(plano(fmt(123450, 'EUR'))).toBe('€ 1.234,50')
    expect(plano(fmt(150000, 'CLP'))).toBe('CLP 1.500,00')
    // El yen no tiene centavos, pero los montos se guardan en centavos: igual van dos decimales.
    expect(plano(fmt(100050, 'JPY'))).toBe('¥ 1.000,50')
    expect([simbolo('PEN'), nombreMonedas('PEN')]).toEqual(['PEN', 'Soles peruanos'])
  })
})

describe('parseMonto', () => {
  it('entiende los formatos que se escriben a mano', () => {
    expect(parseMonto('1500')).toBe(150000)
    expect(parseMonto('1.500')).toBe(150000)
    expect(parseMonto('1.234,56')).toBe(123456)
    expect(parseMonto('1234.5')).toBe(123450)
    expect(parseMonto('$ 1.250.000')).toBe(125000000)
  })

  it('devuelve null si no es un número', () => {
    expect(parseMonto('')).toBeNull()
    expect(parseMonto('.')).toBeNull()
    expect(parseMonto('12a')).toBeNull()
  })
})

describe('montoAInput', () => {
  it('saca los decimales en cero y completa los que faltan', () => {
    expect(montoAInput(150000)).toBe('1500')
    expect(montoAInput(123450)).toBe('1234,50')
  })
})

describe('conMiles', () => {
  it('pone los puntos de miles mientras se escribe', () => {
    expect(conMiles('1250000')).toBe('1.250.000')
    expect(conMiles('1250000,5')).toBe('1.250.000,5')
  })

  it('toma un punto al final como coma y corta en dos decimales', () => {
    expect(conMiles('1250.')).toBe('1.250,')
    expect(conMiles('10,999')).toBe('10,99')
  })

  it('lo que devuelve lo vuelve a leer parseMonto', () => {
    expect(parseMonto(conMiles('1234567,8'))).toBe(123456780)
  })
})
