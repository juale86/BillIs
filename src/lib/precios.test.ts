import { expect, test } from 'vitest'
import { dia, mov } from '../test/fabricas'
import { preciosDe, resumenPrecios } from './precios'

const yerba = (cent: number, d: number, c = {}) => mov({ descripcion: 'Yerba', precioUnitCent: cent, totalCent: cent, fecha: dia(2026, 11, d), ...c })

test('las compras de un producto van de la más nueva a la más vieja, sin otros productos, ingresos ni el que se edita', () => {
  const editando = yerba(300000, 20)
  const movs = [
    yerba(200000, 1, { lugar: 'Coto' }),
    yerba(250000, 10, { descripcion: 'yerba ', lugar: 'Día' }),
    editando,
    mov({ descripcion: 'Leche', fecha: dia(2026, 11, 5) }),
    mov({ descripcion: 'Yerba', tipo: 'ingreso', fecha: dia(2026, 11, 6) }),
  ]
  // descripcionNorm viene de la fábrica con la descripción de cada uno: "yerba " normaliza igual.
  expect(preciosDe(movs, 'YERBA', editando.id).map((p) => [p.cent, p.lugar])).toEqual([
    [250000, 'Día'],
    [200000, 'Coto'],
  ])
})

test('el resumen toma la moneda de la última compra: la más barata, la más cara y cuánto subió desde la primera', () => {
  const ps = preciosDe(
    [yerba(200000, 1), yerba(180000, 5, { lugar: 'Día' }), yerba(300000, 10), yerba(500, 12, { moneda: 'USD' }), yerba(250000, 15)],
    'Yerba',
  )
  const r = resumenPrecios(ps)!
  expect([r.moneda, r.barato.cent, r.barato.lugar, r.caro.cent, r.cambioPct]).toEqual(['ARS', 180000, 'Día', 300000, 25])
  expect(resumenPrecios(ps.slice(0, 1))!.cambioPct).toBeNull()
})
