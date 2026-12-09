import { describe, expect, it } from 'vitest'
import { dia, mov } from '../test/fabricas'
import { claveMes, resumenMes, saldos, sumarMeses } from './calculos'

const nov = claveMes(dia(2026, 11, 1))

describe('sumarMeses', () => {
  it('mantiene el día y la hora', () => {
    expect(sumarMeses(dia(2026, 11, 16, 9, 30), 2)).toBe(dia(2027, 1, 16, 9, 30))
  })

  it('si el mes es más corto, va al último día (31/1 + 1 → 28/2)', () => {
    expect(sumarMeses(dia(2027, 1, 31), 1)).toBe(dia(2027, 2, 28))
    expect(sumarMeses(dia(2027, 1, 31), 2)).toBe(dia(2027, 3, 31))
  })
})

describe('resumenMes', () => {
  it('cuenta tu parte del gasto, no el total', () => {
    const r = resumenMes([mov({ totalCent: 100000, miParteCent: 50000 })], nov, 'ARS')
    expect(r.gastos).toBe(50000)
  })

  it('reparte las cuotas por mes y deja el resto como pendiente', () => {
    const movs = [mov({ totalCent: 90000, cuotas: { cantidad: 3 } })]
    expect(resumenMes(movs, nov, 'ARS')).toMatchObject({ gastos: 30000, cuotasPendientes: 60000 })
    expect(resumenMes(movs, nov + 2, 'ARS')).toMatchObject({ gastos: 30000, cuotasPendientes: 0 })
  })

  it('los centavos que no se reparten parejo van a la última cuota', () => {
    const movs = [mov({ totalCent: 100000, cuotas: { cantidad: 3 } })]
    expect(resumenMes(movs, nov, 'ARS').gastos).toBe(33333)
    expect(resumenMes(movs, nov + 2, 'ARS').gastos).toBe(33334)
  })

  it('separa por moneda y agrupa por categoría', () => {
    const movs = [
      mov({ totalCent: 1000, categoriaId: 'super' }),
      mov({ totalCent: 2000, categoriaId: 'super' }),
      mov({ totalCent: 500, moneda: 'USD', categoriaId: 'super' }),
      mov({ tipo: 'ingreso', totalCent: 9000 }),
    ]
    const r = resumenMes(movs, nov, 'ARS')
    expect(r).toMatchObject({ gastos: 3000, ingresos: 9000 })
    expect(r.porCategoria.get('super')).toBe(3000)
  })

  it('un cambio de moneda resta en una y suma en la otra, sin ser gasto ni ingreso', () => {
    const venta = mov({ tipo: 'cambio', moneda: 'USD', totalCent: 50000, cambio: { moneda: 'ARS', totalCent: 72500000 } })
    expect(resumenMes([venta], nov, 'USD')).toMatchObject({ cambios: -50000, gastos: 0, ingresos: 0 })
    expect(resumenMes([venta], nov, 'ARS')).toMatchObject({ cambios: 72500000, gastos: 0, ingresos: 0 })
  })

  it('con mes null suma todo, sin importar la fecha', () => {
    const movs = [mov({ fecha: dia(2025, 1, 1) }), mov({ fecha: dia(2026, 11, 1) })]
    expect(resumenMes(movs, null, 'ARS').gastos).toBe(200000)
  })
})

describe('saldos', () => {
  const yo = 'yo'

  it('si pagó otra persona, le debés tu parte (negativo)', () => {
    const s = saldos([mov({ totalCent: 10000, miParteCent: 5000, pagadorId: 'ana' })], yo)
    expect(s.get('ana')?.get('ARS')).toBe(-5000)
  })

  it('si pagaste vos y compartís, te deben la diferencia (positivo)', () => {
    const s = saldos([mov({ totalCent: 10000, miParteCent: 3000, pagadorId: yo, contraparteId: 'ana' })], yo)
    expect(s.get('ana')?.get('ARS')).toBe(7000)
  })

  it('un pago de deuda salda lo que se debía', () => {
    const s = saldos(
      [
        mov({ totalCent: 10000, miParteCent: 5000, pagadorId: 'ana' }),
        mov({ tipo: 'pagoDeuda', totalCent: 5000, pagadorId: yo, contraparteId: 'ana' }),
      ],
      yo,
    )
    expect(s.get('ana')?.get('ARS')).toBe(0)
  })
})
