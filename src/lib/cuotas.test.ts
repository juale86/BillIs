import { describe, expect, it } from 'vitest'
import { mov } from '../test/fabricas'
import { conInteres } from './cuotas'

const pan = mov({ id: 'pan', totalCent: 100000 })
const queso = mov({ id: 'queso', totalCent: 50000 })

describe('conInteres', () => {
  it('reparte el interés entre los productos según lo que vale cada uno, con los centavos sueltos en el último', () => {
    expect(conInteres([pan, queso], 3, 180001)).toEqual([
      { totalCent: 120001, cuotas: { cantidad: 3, precioContadoCent: 100000 } },
      { totalCent: 60000, cuotas: { cantidad: 3, precioContadoCent: 50000 } },
    ])
  })

  it('sin total financiado (o igual al de contado) quedan las cuotas sin interés', () => {
    const sin = [{ totalCent: 100000, cuotas: { cantidad: 3 } }, { totalCent: 50000, cuotas: { cantidad: 3 } }]
    expect(conInteres([pan, queso], 3, null)).toEqual(sin)
    expect(conInteres([pan, queso], 3, 150000)).toEqual(sin)
  })

  it('al pasar a una sola cuota vuelve al precio de contado', () => {
    const financiado = mov({ totalCent: 120000, cuotas: { cantidad: 3, precioContadoCent: 100000 } })
    expect(conInteres([financiado], 1, 120000)).toEqual([{ totalCent: 100000, cuotas: undefined }])
  })
})
