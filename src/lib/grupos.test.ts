import { describe, expect, it } from 'vitest'
import { gruposDesde, sugerirGrupo } from './grupos'

const grupos = gruposDesde(null)
const sugerir = (nombre: string, marca = '') => sugerirGrupo(nombre, marca, {}, [], grupos)

describe('sugerirGrupo', () => {
  it('adivina por el comienzo de una palabra del producto', () => {
    expect(sugerir('Galletitas de agua')).toBe('almacen')
    expect(sugerir('Tomate perita')).toBe('verduleria')
  })

  it('gana la palabra más larga: "leche en polvo" antes que "leche"', () => {
    expect(sugerir('Leche en polvo')).toBe('almacen')
    expect(sugerir('Leche entera')).toBe('frescos')
  })

  it('"té" es palabra entera: no confunde "tenedor"', () => {
    expect(sugerir('Té verde')).toBe('almacen')
    expect(sugerir('Tenedor')).toBeNull()
  })

  it('también mira la marca', () => {
    expect(sugerir('Líquido para ropa', 'Skip')).toBe('limpieza')
  })

  it('lo elegido a mano antes gana sobre el diccionario, y si no, lo de la lista', () => {
    expect(sugerirGrupo('Leche', '', { leche: 'almacen' }, [], grupos)).toBe('almacen')
    expect(sugerirGrupo('Leche', '', {}, [{ nombre: 'LECHE', grupo: 'bebidas' }], grupos)).toBe('bebidas')
  })

  it('no sugiere un grupo que se borró', () => {
    const sinFrescos = grupos.filter((g) => g.id !== 'frescos')
    expect(sugerirGrupo('Leche entera', '', { 'leche entera': 'frescos' }, [], sinFrescos)).toBeNull()
  })
})
