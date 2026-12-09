import { describe, expect, it } from 'vitest'
import { mov } from '../test/fabricas'
import { lugarCercano } from './ubicacion'

// 0,001° de latitud son unos 111 m.
const en = (lat: number) => ({ lat, lon: -58.4, precision: 10 })

describe('lugarCercano', () => {
  it('el lugar donde ya compraste más cerca, a menos de 150 m', () => {
    const movs = [mov({ lugar: 'Coto', ubicacion: en(-34.601) }), mov({ lugar: 'Día', ubicacion: en(-34.6005) })]
    expect(lugarCercano(movs, en(-34.6))).toBe('Día')
  })

  it('más lejos de 150 m, o sin lugar escrito, no cuenta', () => {
    const movs = [mov({ lugar: 'Coto', ubicacion: en(-34.602) }), mov({ ubicacion: en(-34.6) })]
    expect(lugarCercano(movs, en(-34.6))).toBeNull()
  })
})
