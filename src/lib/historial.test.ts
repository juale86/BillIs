import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '../db/db'
import type { GastoCargado } from '../db/types'
import { categoria, dia, mov } from '../test/fabricas'
import { aplicarCorreccion, cambios, cargaDe, cargaDeItem, historialAlEditar, movDeCarga, textoCampo } from './historial'
import type { ItemLista } from './listas'

const carga = (c: Partial<GastoCargado> = {}): GastoCargado => ({
  descripcion: 'Leche',
  marca: null,
  cantidad: 1,
  precioUnitCent: 1000,
  promo: null,
  totalCent: 1000,
  moneda: 'ARS',
  fecha: dia(2026, 11, 15, 12, 0),
  lugar: null,
  comentario: null,
  categoria: null,
  cargadoEn: 0,
  ...c,
})

const item = (c: Partial<ItemLista> = {}): ItemLista => ({
  id: 'i1',
  nombre: 'Leche',
  cantidad: null,
  marca: null,
  comprado: true,
  agregadoPorUid: 'u1',
  agregadoPor: 'Ana',
  compradoPorUid: 'u2',
  compradoPor: 'Juan',
  montoCent: null,
  moneda: null,
  creadoEn: 0,
  modificadoEn: 5,
  ...c,
})

describe('cambios', () => {
  it('un cambio de precio no cuenta además el total que cambió por él', () => {
    expect(cambios(carga(), carga({ precioUnitCent: 1200, totalCent: 1200 }))).toEqual(['precioUnitCent'])
  })

  it('el total solo cuenta si cambió sin otra explicación', () => {
    expect(cambios(carga(), carga({ totalCent: 900 }))).toEqual(['totalCent'])
  })

  it('ignora segundos de la fecha y espacios de más', () => {
    expect(cambios(carga(), carga({ fecha: carga().fecha + 30000, marca: null, lugar: ' ' }))).toEqual([])
  })
})

describe('historialAlEditar', () => {
  const cats = [categoria('Súper')]

  it('sin cambios reales deja el historial como estaba', () => {
    const m = mov()
    expect(historialAlEditar(m, { ...m }, 'vos', cats)).toBeUndefined()
  })

  it('guarda lo primero que se cargó y lo mantiene en los cambios siguientes', () => {
    const v1 = mov({ precioUnitCent: 1000, totalCent: 1000 })
    const v2 = { ...v1, precioUnitCent: 1200, totalCent: 1200 }
    const h2 = historialAlEditar(v1, v2, 'vos', cats)
    expect(h2?.original.precioUnitCent).toBe(1000)
    const h3 = historialAlEditar({ ...v2, historial: h2 }, { ...v2, precioUnitCent: 1500, totalCent: 1500 }, 'vos', cats)
    expect(h3?.original.precioUnitCent).toBe(1000)
  })
})

describe('cargaDeItem', () => {
  it('un comprado viejo (sin gasto) saca el precio unitario del monto y la cantidad', () => {
    expect(cargaDeItem(item({ cantidad: '3', montoCent: 3000 }))).toMatchObject({ cantidad: 3, precioUnitCent: 1000, totalCent: 3000 })
    expect(cargaDeItem(item({ cantidad: '1 kg', montoCent: 3000 }))).toMatchObject({ cantidad: 1, precioUnitCent: 3000 })
  })
})

describe('textoCampo', () => {
  it('se lee como en el formulario', () => {
    expect(textoCampo('marca', carga())).toBe('sin marca')
    expect(textoCampo('comentario', carga({ comentario: 'oferta' }))).toBe('“oferta”')
    expect(textoCampo('promo', carga({ promo: { tipo: 'nxm', lleva: 3, paga: 2 } }))).toBe('3x2')
  })
})

describe('aplicarCorreccion (en la base local)', () => {
  beforeEach(async () => {
    await db.movimientos.clear()
    await db.categorias.clear()
  })

  it('pasa la corrección del dueño a tu gasto, recalcula tu parte y saca el interés de las cuotas', async () => {
    const m = mov({
      totalCent: 2000,
      parte: { modo: 'mitad' },
      miParteCent: 1000,
      cuotas: { cantidad: 3, precioContadoCent: 1800 },
      listaItem: { listaId: 'l1', itemId: 'i1' },
    })
    await db.movimientos.add(m)
    const it = item({ gasto: carga({ precioUnitCent: 3000, totalCent: 3000 }), corregidoEn: 99, corregidoPor: 'Ana' })
    await aplicarCorreccion(m, it, [])
    const g = await db.movimientos.get(m.id)
    expect(g).toMatchObject({ totalCent: 3000, miParteCent: 1500, cuotas: { cantidad: 3 } })
    expect(g?.cuotas?.precioContadoCent).toBeUndefined()
    expect(g?.listaItem?.corregidoEn).toBe(99)
    expect(g?.historial).toMatchObject({ editadoPor: 'Ana', original: { totalCent: 2000 } })
  })

  it('la categoría viaja por nombre: usa la tuya o la crea si no existe', async () => {
    const m = mov({ listaItem: { listaId: 'l1', itemId: 'i1' } })
    await db.movimientos.add(m)
    await aplicarCorreccion(m, item({ gasto: carga({ categoria: 'Lácteos' }), corregidoEn: 1 }), [])
    const nueva = (await db.categorias.toArray()).find((c) => c.nombre === 'Lácteos')
    expect(nueva).toBeDefined()
    expect((await db.movimientos.get(m.id))?.categoriaId).toBe(nueva?.id)
  })

  it('sin corrección del dueño no toca nada', async () => {
    const m = mov({ listaItem: { listaId: 'l1', itemId: 'i1' } })
    await db.movimientos.add(m)
    await aplicarCorreccion(m, item({ gasto: carga({ totalCent: 5 }) }), [])
    expect((await db.movimientos.get(m.id))?.totalCent).toBe(m.totalCent)
  })
})

describe('movDeCarga', () => {
  it('vuelve a los campos del gasto (el total lo calcula el formulario); una categoría que no tenés queda con ~ para ofrecerla igual', () => {
    const almacen = categoria('Almacén')
    const g = carga({ categoria: 'almacen', marca: 'La Serenísima', lugar: 'Coto' })
    const m = movDeCarga(g, [almacen])
    expect(m.categoriaId).toBe(almacen.id)
    expect(cargaDe({ ...mov(), ...m, totalCent: g.totalCent, creadoEn: g.cargadoEn }, [almacen])).toEqual({ ...g, categoria: 'Almacén' })
    expect(movDeCarga(carga({ categoria: 'Kiosco' }), [almacen]).categoriaId).toBe('~Kiosco')
  })
})
