import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db, setAjuste } from '../db/db'
import { dia, metodo, mov, persona, vaciarBase } from '../test/fabricas'
import { exportarCSV, exportarJSON, importarJSON, necesitaRespaldo } from './respaldo'

const DIA = 24 * 60 * 60 * 1000

/** Captura el archivo que la app manda a descargar. */
function capturarDescarga() {
  const archivos: Blob[] = []
  vi.stubGlobal('document', { createElement: () => ({ click: () => {} }) })
  vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => {
    archivos.push(b as Blob)
    return 'blob:billis'
  })
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  // Sin ignoreBOM, el decodificador se come la marca BOM que el CSV necesita para Excel.
  return async () => new TextDecoder('utf-8', { ignoreBOM: true }).decode(await archivos[0].arrayBuffer())
}

beforeEach(vaciarBase)
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('respaldo JSON', () => {
  it('exportar e importar deja los mismos datos', async () => {
    const leer = capturarDescarga()
    await db.movimientos.add(mov({ descripcion: 'Leche' }))
    await exportarJSON()
    const json = await leer()

    await db.movimientos.add(mov({ descripcion: 'Pan' }))
    await importarJSON(new File([json], 'billis.json'))
    expect((await db.movimientos.toArray()).map((m) => m.descripcion)).toEqual(['Leche'])
  })

  it('rechaza un archivo que no es de BillIs sin tocar los datos', async () => {
    await db.movimientos.add(mov())
    await expect(importarJSON(new File(['{"app":"otra"}'], 'x.json'))).rejects.toThrow('no es un respaldo de BillIs')
    expect(await db.movimientos.count()).toBe(1)
  })
})

describe('exportar CSV', () => {
  it('con ";" para Excel en español, comas decimales (entre comillas), nombres en lugar de ids y sin los borrados', async () => {
    const leer = capturarDescarga()
    const ana = persona('Ana')
    const visa = metodo('Visa')
    await db.personas.add(ana)
    await db.metodosPago.add(visa)
    await db.movimientos.bulkAdd([
      mov({ descripcion: 'Vino; tinto', totalCent: 123456, pagadorId: ana.id, metodoPagoId: visa.id, fecha: dia(2026, 11, 7, 9, 5) }),
      mov({ descripcion: 'Borrado', borradoEn: 1 }),
    ])
    await exportarCSV()
    const csv = await leer()
    expect(csv.startsWith('﻿Fecha;Tipo;Producto')).toBe(true)
    const filas = csv.split('\n')
    expect(filas).toHaveLength(2)
    expect(filas[1]).toContain('07/11/26 09:05;gasto;"Vino; tinto"')
    expect(filas[1]).toContain(';"1234,56";')
    expect(filas[1]).toContain(';Visa;Ana;')
  })
})

describe('necesitaRespaldo', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 10, 15))
  })

  it('sin movimientos no avisa', async () => {
    expect(await necesitaRespaldo()).toBe(false)
  })

  it('sin respaldo previo cuenta desde el primer movimiento, no desde siempre', async () => {
    await db.movimientos.add(mov({ creadoEn: Date.now() - 3 * DIA }))
    expect(await necesitaRespaldo()).toBe(false)
    vi.setSystemTime(Date.now() + 5 * DIA)
    expect(await necesitaRespaldo()).toBe(true)
  })

  it('avisa cuando el último respaldo tiene más de una semana', async () => {
    await db.movimientos.add(mov({ creadoEn: 0 }))
    await setAjuste('ultimoRespaldo', Date.now() - 6 * DIA)
    expect(await necesitaRespaldo()).toBe(false)
    await setAjuste('ultimoRespaldo', Date.now() - 8 * DIA)
    expect(await necesitaRespaldo()).toBe(true)
  })
})
