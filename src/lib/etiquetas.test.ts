import { beforeEach, describe, expect, it } from 'vitest'
import { db, getAjuste, setAjuste } from '../db/db'
import { mov, vaciarBase } from '../test/fabricas'
import { borrarEtiqueta, cambiarEtiqueta, limpiarEtiqueta, sinRepetidas, tieneEtiqueta, todasEtiquetas } from './etiquetas'

describe('etiquetas', () => {
  it('no distinguen mayúsculas ni acentos', () => {
    expect(tieneEtiqueta(mov({ etiquetas: ['Brasil'] }), 'brásil')).toBe(true)
    expect(sinRepetidas(['Brasil', 'BRASIL', 'Viaje', ''])).toEqual(['Brasil', 'Viaje'])
  })

  it('todas: las creadas en Ajustes y las usadas, sin repetir y de la A a la Z', () => {
    expect(todasEtiquetas([mov({ etiquetas: ['Viaje', 'brasil'] })], ['Brasil', 'Auto'])).toEqual(['Auto', 'Brasil', 'Viaje'])
  })

  it('limpiarEtiqueta saca el # y los espacios de más, y corta en 30 letras', () => {
    expect(limpiarEtiqueta('  ##Viaje   a Brasil ')).toBe('Viaje a Brasil')
    expect(limpiarEtiqueta('x'.repeat(40))).toHaveLength(30)
  })
})

describe('cambiarEtiqueta (en la base local)', () => {
  beforeEach(vaciarBase)

  it('renombra en todos los movimientos, en las guardadas y en la fija', async () => {
    const m = mov({ etiquetas: ['brasil', 'Viaje'] })
    await db.movimientos.add(m)
    await setAjuste('etiquetas', ['Brasil'])
    await setAjuste('etiquetaFija', 'BRASIL')
    await cambiarEtiqueta('Brasil', 'Brasil 2026')
    expect((await db.movimientos.get(m.id))?.etiquetas).toEqual(['Viaje', 'Brasil 2026'])
    expect(await getAjuste('etiquetas', [])).toEqual(['Brasil 2026'])
    expect(await getAjuste('etiquetaFija', null)).toBe('Brasil 2026')
  })

  it('renombrar a una que el movimiento ya tenía no la repite', async () => {
    const m = mov({ etiquetas: ['Brasil', 'Viaje'] })
    await db.movimientos.add(m)
    await cambiarEtiqueta('Brasil', 'viaje')
    expect((await db.movimientos.get(m.id))?.etiquetas).toEqual(['Viaje'])
  })

  it('borrarla la saca de todos lados', async () => {
    const m = mov({ etiquetas: ['Brasil'] })
    await db.movimientos.add(m)
    await setAjuste('etiquetaFija', 'Brasil')
    await cambiarEtiqueta('Brasil', null)
    expect((await db.movimientos.get(m.id))?.etiquetas).toBeUndefined()
    expect(await getAjuste('etiquetaFija', 'x')).toBeNull()
  })

  it('borrar devuelve cómo deshacerlo: vuelve a cada movimiento, a las guardadas y a la fija', async () => {
    const m = mov({ etiquetas: ['Viaje', 'Brasil'] })
    await db.movimientos.add(m)
    await setAjuste('etiquetas', ['Brasil'])
    await setAjuste('etiquetaFija', 'Brasil')
    const deshacer = await borrarEtiqueta('Brasil')
    expect((await db.movimientos.get(m.id))?.etiquetas).toEqual(['Viaje'])
    await deshacer()
    expect((await db.movimientos.get(m.id))?.etiquetas).toEqual(['Viaje', 'Brasil'])
    expect(await getAjuste('etiquetas', [])).toEqual(['Brasil'])
    expect(await getAjuste('etiquetaFija', null)).toBe('Brasil')
  })
})
