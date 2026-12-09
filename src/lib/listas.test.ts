import { describe, expect, it } from 'vitest'
import type { GastoCargado } from '../db/types'
import { datosCompra, datosCorreccion, extraerListaId, filtrar, nuevoItem, permisosDe, totales, type ItemLista, type Lista } from './listas'

const lista = (c: Partial<Lista> = {}): Lista => ({
  id: 'L1',
  nombre: 'Súper',
  duenoUid: 'ana',
  duenoNombre: 'Ana',
  miembros: { ana: 'Ana', beto: 'Beto' },
  miembroUids: ['ana', 'beto'],
  pendientes: {},
  cerrada: false,
  cerradaEn: null,
  creadoEn: 0,
  ...c,
})

const item = (c: Partial<ItemLista> = {}): ItemLista => ({
  id: 'i1',
  ...nuevoItem({ nombre: 'Leche', cantidad: '', marca: '', grupo: null }, 'ana', 'Ana', 0),
  ...c,
})

const carga = (c: Partial<GastoCargado> = {}): GastoCargado => ({
  descripcion: 'Leche',
  marca: null,
  cantidad: 1,
  precioUnitCent: 150000,
  promo: null,
  totalCent: 150000,
  moneda: 'ARS',
  fecha: 0,
  lugar: null,
  comentario: null,
  categoria: null,
  cargadoEn: 0,
  ...c,
})

describe('permisosDe', () => {
  it('la dueña puede todo', () => {
    expect(permisosDe(lista(), 'ana')).toEqual({ agregar: true, comprar: true, editar: true })
  })

  it('un miembro nuevo solo agrega en las de compras, y también tilda en las de tareas', () => {
    expect(permisosDe(lista(), 'beto')).toEqual({ agregar: true, comprar: false, editar: false })
    expect(permisosDe(lista({ tipo: 'tareas' }), 'beto')).toEqual({ agregar: true, comprar: true, editar: false })
  })

  it('lo que da la dueña pisa lo de por defecto', () => {
    expect(permisosDe(lista({ permisos: { beto: { comprar: true, agregar: false } } }), 'beto')).toEqual({
      agregar: false,
      comprar: true,
      editar: false,
    })
  })
})

describe('extraerListaId', () => {
  it('acepta el link completo o solo el código, y nada más', () => {
    const id = 'AbCdEfGhIjKlMnOpQrSt'
    expect(extraerListaId(`https://x.github.io/BillIs/?lista=${id}`)).toBe(id)
    expect(extraerListaId(`  ${id} `)).toBe(id)
    expect(extraerListaId('hola')).toBeNull()
  })
})

describe('nuevoItem', () => {
  it('recorta los textos, lo vacío queda en null y lo último agregado va primero', () => {
    const a = nuevoItem({ nombre: '  Yerba  ', cantidad: ' ', marca: 'x'.repeat(80), grupo: null }, 'ana', 'Ana', 1000)
    expect(a).toMatchObject({ nombre: 'Yerba', cantidad: null, comprado: false, agregadoPorUid: 'ana', orden: -1000 })
    expect(a.marca).toHaveLength(60)
    expect(nuevoItem({ nombre: 'b', cantidad: '', marca: '', grupo: null }, 'ana', 'Ana', 2000).orden).toBeLessThan(a.orden!)
  })
})

describe('datosCompra', () => {
  it('comprado sin gasto queda sin monto', () => {
    expect(datosCompra('beto', 'Beto', carga(), 1)).toMatchObject({ comprado: true, montoCent: 150000, moneda: 'ARS' })
    expect(datosCompra('beto', 'Beto', null, 1)).toMatchObject({ comprado: true, montoCent: null, moneda: null })
  })
})

describe('datosCorreccion', () => {
  it('lo que cargó quien compró se guarda solo la primera vez', () => {
    const primero = carga()
    const it1 = item({ comprado: true, montoCent: 150000, gasto: primero })
    expect(datosCorreccion(it1, carga({ totalCent: 120000 }), 'Ana', primero, 1).original).toBe(primero)
    const yaCorregido = { ...it1, original: primero }
    expect(datosCorreccion(yaCorregido, carga({ totalCent: 100000 }), 'Ana', carga({ totalCent: 120000 }), 2).original).toBe(primero)
  })

  it('una cantidad como "1 kg" se respeta; más de uno pasa a ser el número', () => {
    const it1 = item({ cantidad: '1 kg', comprado: true })
    expect(datosCorreccion(it1, carga({ cantidad: 1 }), 'Ana', carga(), 1).cantidad).toBe('1 kg')
    expect(datosCorreccion(it1, carga({ cantidad: 3 }), 'Ana', carga(), 1).cantidad).toBe('3')
  })

  it('comprado sin gasto y corregido sin precio sigue sin monto', () => {
    const it1 = item({ comprado: true, montoCent: null })
    expect(datosCorreccion(it1, carga({ totalCent: 0 }), 'Ana', carga({ totalCent: 0 }), 1).montoCent).toBeNull()
  })
})

describe('totales y filtrar', () => {
  it('el total suma solo lo comprado con monto, por moneda', () => {
    const items = [
      item({ comprado: true, montoCent: 1000, moneda: 'ARS' }),
      item({ comprado: true, montoCent: 500, moneda: 'ARS' }),
      item({ comprado: true, montoCent: 200, moneda: 'USD' }),
      item({ comprado: true, montoCent: null }),
      item({ comprado: false, montoCent: 9999 }),
    ]
    expect(totales(items)).toEqual([
      ['ARS', 1500],
      ['USD', 200],
    ])
  })

  it('la búsqueda ignora acentos, mira la marca y filtra por quién lo agregó', () => {
    const items = [item({ id: 'a', nombre: 'Azúcar' }), item({ id: 'b', nombre: 'Yerba', marca: 'Playadito', agregadoPorUid: 'beto' })]
    expect(filtrar(items, { texto: 'azucar', persona: null }).map((i) => i.id)).toEqual(['a'])
    expect(filtrar(items, { texto: 'playa', persona: null }).map((i) => i.id)).toEqual(['b'])
    expect(filtrar(items, { texto: '', persona: 'beto' }).map((i) => i.id)).toEqual(['b'])
  })
})
