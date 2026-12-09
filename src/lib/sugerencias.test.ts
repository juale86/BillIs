import { describe, expect, it } from 'vitest'
import { categoria, dia, mov } from '../test/fabricas'
import { gruposDesde } from './grupos'
import { sugerirCategoria, sugerirDescripciones, sugerirLugares, sugerirMarcas, ultimoPrecio } from './sugerencias'

describe('sugerirDescripciones', () => {
  const movs = [mov({ descripcion: 'Harina para pan' }), mov({ descripcion: 'Pan lactal' }), mov({ descripcion: 'Compañero' })]

  it('sugiere donde empieza una palabra, primero lo que empieza igual', () => {
    expect(sugerirDescripciones(movs, 'gasto', 'pan')).toEqual(['Pan lactal', 'Harina para pan'])
  })

  it('no sugiere lo que ya está escrito entero, ni lo de otro tipo', () => {
    expect(sugerirDescripciones([mov({ descripcion: 'Pan' })], 'gasto', 'pan')).toEqual([])
    expect(sugerirDescripciones(movs, 'ingreso', 'pan')).toEqual([])
  })
})

describe('sugerirLugares y sugerirMarcas', () => {
  it('los más frecuentes primero', () => {
    const movs = [mov({ lugar: 'Día' }), mov({ lugar: 'Coto' }), mov({ lugar: 'coto ' }), mov({ lugar: 'Coto' })]
    expect(sugerirLugares(movs, 'gasto')).toEqual(['Coto', 'Día'])
  })

  it('las marcas son solo las de ese producto', () => {
    const movs = [mov({ descripcion: 'Leche', marca: 'Tregar' }), mov({ descripcion: 'Yogur', marca: 'Ilolay' })]
    expect(sugerirMarcas(movs, 'leche')).toEqual(['Tregar'])
  })
})

describe('ultimoPrecio', () => {
  const movs = [
    mov({ precioUnitCent: 100, marca: 'Tregar', lugar: 'Coto', fecha: dia(2026, 11, 1) }),
    mov({ precioUnitCent: 200, marca: 'Tregar', lugar: 'Día', fecha: dia(2026, 11, 2) }),
    mov({ precioUnitCent: 300, marca: 'Ilolay', lugar: 'Coto', fecha: dia(2026, 11, 3) }),
  ]

  it('prefiere la misma marca y el mismo lugar', () => {
    expect(ultimoPrecio(movs, 'Leche', 'tregar', 'coto')?.cent).toBe(100)
  })

  it('si no hay, la misma marca; después el mismo lugar; si no, el último', () => {
    expect(ultimoPrecio(movs, 'Leche', 'Tregar', 'Carrefour')?.cent).toBe(200)
    expect(ultimoPrecio(movs, 'Leche', 'Otra', 'Coto')?.cent).toBe(300)
    expect(ultimoPrecio(movs, 'Leche', '', '')?.cent).toBe(300)
    expect(ultimoPrecio(movs, 'Pan', '', '')).toBeNull()
  })
})

describe('sugerirCategoria', () => {
  const movs = [
    mov({ descripcion: 'Leche entera', categoriaId: 'super' }),
    mov({ descripcion: 'Nafta', lugar: 'YPF', categoriaId: 'transporte' }),
  ]

  it('por el mismo producto, o por uno que empieza igual mientras se escribe', () => {
    expect(sugerirCategoria(movs, 'gasto', 'Leche entera', '')).toBe('super')
    expect(sugerirCategoria(movs, 'gasto', 'lech', '')).toBe('super')
  })

  it('si el producto es nuevo, por lo que se compra en ese lugar', () => {
    expect(sugerirCategoria(movs, 'gasto', 'Agua', 'ypf')).toBe('transporte')
  })

  it('si no, adivina el grupo por el nombre y lo lleva a una categoría que exista', () => {
    const verduleria = categoria('Verdulería')
    const dic = { categorias: [categoria('Súper'), verduleria], grupos: gruposDesde(null), aprendidos: {} }
    expect(sugerirCategoria([], 'gasto', 'Tomate perita', '', dic)).toBe(verduleria.id)
    expect(sugerirCategoria([], 'gasto', 'Tomate perita', '')).toBeUndefined()
  })
})
