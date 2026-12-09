import { describe, expect, it } from 'vitest'
import { dia, mov, plano } from '../test/fabricas'
import { claveMes } from './calculos'
import { SIN_FILTROS_MOV } from './filtrosMov'
import type { Grupo } from './grupos'
import type { ItemLista } from './listas'
import { agruparPorDia, montosCompra, movsVisibles, renglonesDe, repartirAjenos, resumenBusqueda, seccionesDe } from './listadoMovs'

const item = (c: Partial<ItemLista>): ItemLista => ({
  id: 'i1',
  nombre: 'Pan',
  cantidad: null,
  marca: null,
  comprado: true,
  agregadoPorUid: 'ana',
  agregadoPor: 'Ana',
  compradoPorUid: 'ana',
  compradoPor: 'Ana',
  montoCent: 50000,
  moneda: 'ARS',
  creadoEn: 0,
  modificadoEn: 0,
  ...c,
})

const nov = claveMes(dia(2026, 11, 15))

describe('movsVisibles y agruparPorDia', () => {
  it('sin filtros se ve el mes; con filtros, el período desde hoy', () => {
    const viejo = mov({ descripcion: 'Yerba', fecha: dia(2026, 9, 10) })
    const deNov = mov({ fecha: dia(2026, 11, 3) })
    expect(movsVisibles([viejo, deNov], SIN_FILTROS_MOV, nov, nov)).toEqual([deNov])
    const filtros = { ...SIN_FILTROS_MOV, texto: 'yerba' }
    expect(movsVisibles([viejo, deNov], filtros, nov, nov)).toEqual([viejo])
    expect(movsVisibles([viejo, deNov], { ...filtros, periodo: 'mes' as const }, nov, nov)).toEqual([])
  })

  it('agrupa por día los gastos de la misma compra; los ingresos y los días distintos van aparte', () => {
    const leche = mov({ compraId: 'c1', fecha: dia(2026, 11, 15, 10) })
    const pan = mov({ compraId: 'c1', fecha: dia(2026, 11, 15, 11) })
    const sueldo = mov({ tipo: 'ingreso', compraId: 'c1', fecha: dia(2026, 11, 15, 9) })
    const ayer = mov({ compraId: 'c1', fecha: dia(2026, 11, 14) })
    const dias = agruparPorDia(movsVisibles([leche, pan, sueldo, ayer], SIN_FILTROS_MOV, nov, nov))
    expect(dias.map((d) => d.grupos)).toEqual([[[pan, leche], [sueldo]], [[ayer]]])
  })
})

describe('resumenBusqueda', () => {
  it('cuenta los resultados y suma tu parte de los gastos y lo cobrado, por moneda', () => {
    const movs = [
      mov({ totalCent: 100000, miParteCent: 50000 }),
      mov({ totalCent: 500, moneda: 'USD' }),
      mov({ tipo: 'ingreso', totalCent: 300000 }),
    ]
    expect(plano(resumenBusqueda(movs, '12m'))).toBe('3 resultados en el último año, gastaste $ 500,00 + US$ 5,00 (tu parte), cobraste $ 3.000,00')
    expect(plano(resumenBusqueda([], 'mes'))).toBe('0 resultados en el mes, gastaste $ 0,00 (tu parte)')
  })
})

describe('lo que compraron otros miembros', () => {
  const temprano = mov({ compraId: 'c1', fecha: dia(2026, 11, 1), listaItem: { listaId: 'L1', itemId: 'mio' } })
  const tarde = mov({ compraId: 'c2', fecha: dia(2026, 11, 20), listaItem: { listaId: 'L1', itemId: 'mio2' } })

  it('va a tu compra con esa lista más cercana en el tiempo, sin repetir lo que compraste vos', () => {
    const pan = item({ id: 'pan', modificadoEn: dia(2026, 11, 2) })
    const queso = item({ id: 'queso', modificadoEn: dia(2026, 11, 18) })
    const mio = item({ id: 'mio' })
    const deOtraLista = item({ id: 'x' })
    const res = repartirAjenos([temprano, tarde], { L1: [pan, queso, mio], L2: [deOtraLista] })
    expect(Object.fromEntries(res)).toEqual({ c1: [pan], c2: [queso] })
  })

  it('el total real suma lo que pagaron los demás; tu parte sale solo si es distinta', () => {
    const g = [mov({ totalCent: 100000 })]
    expect(montosCompra(g, [item({}), item({ montoCent: null })])).toEqual({
      total: expect.stringMatching(/1\.000,00/),
      real: expect.stringMatching(/1\.500,00/),
      mia: null,
    })
    expect(plano(montosCompra([mov({ totalCent: 100000, miParteCent: 40000 })], []).mia!)).toBe('$ 400,00')
  })
})

describe('seccionesDe', () => {
  const grupos: Grupo[] = [
    { id: 'almacen', corto: 'Almacén', nombre: 'Almacén' },
    { id: 'frescos', corto: 'Frescos', nombre: 'Frescos' },
  ]
  const renglones = renglonesDe(
    [mov({ descripcion: 'Leche', fecha: 2 }), mov({ descripcion: 'Arroz', marca: 'Gallo', fecha: 3 })],
    [item({ nombre: 'Tornillos', modificadoEn: 1 }), item({ id: 'i2', nombre: 'Queso', grupo: 'almacen', modificadoEn: 4 })],
  )
  const nombres = (s: ReturnType<typeof seccionesDe>) => s.map((x) => [x.titulo, x.items.map((r) => r.nombre)])

  it('manual deja lo último arriba y la lupa busca en nombre y marca', () => {
    expect(nombres(seccionesDe(renglones, '', 'manual', grupos, {}))).toEqual([[null, ['Queso', 'Arroz', 'Leche', 'Tornillos']]])
    expect(nombres(seccionesDe(renglones, 'gallo', 'alfabetico', grupos, {}))).toEqual([[null, ['Arroz']]])
  })

  it('por grupos manda el grupo de la lista, después lo aprendido, y lo demás va a "Sin grupo"', () => {
    expect(nombres(seccionesDe(renglones, '', 'grupos', grupos, { leche: 'frescos', arroz: 'almacen' }))).toEqual([
      ['Almacén', ['Arroz', 'Queso']],
      ['Frescos', ['Leche']],
      ['Sin grupo', ['Tornillos']],
    ])
  })
})
