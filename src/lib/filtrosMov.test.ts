import { describe, expect, it } from 'vitest'
import { mov } from '../test/fabricas'
import { enPeriodo, filtrarMovs, hayFiltrosMov, SIN_FILTROS_MOV } from './filtrosMov'

const f = (c: Partial<typeof SIN_FILTROS_MOV>) => ({ ...SIN_FILTROS_MOV, ...c })

describe('filtrarMovs', () => {
  const leche = mov({ descripcion: 'Leche', marca: 'La Serenísima', lugar: 'Coto' })
  const pan = mov({ descripcion: 'Pan', comentario: 'para el asado', etiquetas: ['Brasil'] })
  const sueldo = mov({ tipo: 'ingreso', descripcion: 'Sueldo' })

  it('busca el texto en producto, marca, lugar, comentario y etiquetas, sin acentos', () => {
    expect(filtrarMovs([leche, pan], f({ texto: 'serenisima' }), 'yo')).toEqual([leche])
    expect(filtrarMovs([leche, pan], f({ texto: 'asado' }), 'yo')).toEqual([pan])
    expect(filtrarMovs([leche, pan], f({ texto: 'brasil' }), 'yo')).toEqual([pan])
  })

  it('filtra por tipo y por etiqueta', () => {
    expect(filtrarMovs([leche, sueldo], f({ tipo: 'ingreso' }), 'yo')).toEqual([sueldo])
    expect(filtrarMovs([leche, pan], f({ etiqueta: 'BRASIL' }), 'yo')).toEqual([pan])
  })

  it('"pagó otro" deja solo los gastos que no pagaste vos', () => {
    const deAna = mov({ pagadorId: 'ana' })
    const mio = mov({ pagadorId: 'yo' })
    expect(filtrarMovs([deAna, mio, leche], f({ pagoOtro: true }), 'yo')).toEqual([deAna])
  })
})

describe('enPeriodo', () => {
  const hoy = 2026 * 12 + 10

  it('"Este mes" es el que se ve; los demás cuentan desde hoy', () => {
    expect(enPeriodo(hoy - 5, 'mes', hoy - 5, hoy)).toBe(true)
    expect(enPeriodo(hoy - 2, '3m', hoy - 5, hoy)).toBe(true)
    expect(enPeriodo(hoy - 3, '3m', hoy, hoy)).toBe(false)
    expect(enPeriodo(hoy - 11, '12m', hoy, hoy)).toBe(true)
  })

  it('lo que viene (facturas futuras) también entra', () => {
    expect(enPeriodo(hoy + 2, '3m', hoy, hoy)).toBe(true)
  })
})

describe('hayFiltrosMov', () => {
  it('el período solo no cuenta como filtro', () => {
    expect(hayFiltrosMov(f({ periodo: 'todo' }))).toBe(false)
    expect(hayFiltrosMov(f({ texto: 'pan' }))).toBe(true)
  })
})
