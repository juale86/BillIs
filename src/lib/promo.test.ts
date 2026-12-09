import { describe, expect, it } from 'vitest'
import { cantidadSugerida, describirPromo, miParte, totalConPromo } from './promo'

describe('totalConPromo', () => {
  it('sin promo es precio por cantidad', () => {
    expect(totalConPromo(1000, 3)).toBe(3000)
  })

  it('3x2: cada 3 se pagan 2, y las sueltas a precio lleno', () => {
    const p = { tipo: 'nxm', lleva: 3, paga: 2 } as const
    expect(totalConPromo(1000, 3, p)).toBe(2000)
    expect(totalConPromo(1000, 7, p)).toBe(5000)
  })

  it('2ª al 70 %: cada segunda unidad lleva el descuento', () => {
    const p = { tipo: 'nesima', n: 2, pct: 70 } as const
    expect(totalConPromo(1000, 2, p)).toBe(1300)
    expect(totalConPromo(1000, 3, p)).toBe(2300)
  })

  it('porcentaje sobre el total, redondeado al centavo', () => {
    expect(totalConPromo(999, 1, { tipo: 'pct', pct: 15 })).toBe(849)
  })

  it('"otra" usa el total escrito a mano', () => {
    expect(totalConPromo(1000, 5, { tipo: 'manual', totalCent: 4200 })).toBe(4200)
  })

  it('una promo mal cargada no rompe el total', () => {
    expect(totalConPromo(1000, 3, { tipo: 'nxm', lleva: 0, paga: 2 })).toBe(3000)
  })
})

describe('describirPromo y cantidadSugerida', () => {
  it('se leen como en el súper y sugieren la cantidad que la activa', () => {
    expect(describirPromo({ tipo: 'nxm', lleva: 3, paga: 2 })).toBe('3x2')
    expect(describirPromo({ tipo: 'nesima', n: 2, pct: 70 })).toBe('2ª al 70%')
    expect(cantidadSugerida({ tipo: 'nxm', lleva: 3, paga: 2 })).toBe(3)
    expect(cantidadSugerida({ tipo: 'pct', pct: 10 })).toBe(1)
  })
})

describe('miParte', () => {
  it('todo, mitad, nada y porcentaje', () => {
    expect(miParte(1001, { modo: 'todo' })).toBe(1001)
    expect(miParte(1001, { modo: 'mitad' })).toBe(501)
    expect(miParte(1001, { modo: 'nada' })).toBe(0)
    expect(miParte(1000, { modo: 'pct', pct: 30 })).toBe(300)
  })
})
