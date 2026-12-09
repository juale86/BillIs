import { beforeEach, describe, expect, it } from 'vitest'
import { vaciarBase } from '../test/fabricas'
import { db, getAjuste, inicializar, nuevoBase, normalizar, personaPorNombre, setAjuste, sumarBilleteras } from './db'

beforeEach(vaciarBase)

describe('normalizar', () => {
  it('sin mayúsculas, acentos ni espacios de más', () => {
    expect(normalizar('  Café   con LECHE ')).toBe('cafe con leche')
  })
})

describe('inicializar', () => {
  it('crea "yo", las categorías y los medios de pago de entrada', async () => {
    await inicializar(' Juan ')
    const [yo] = await db.personas.toArray()
    expect(yo).toMatchObject({ nombre: 'Juan', esYo: true })
    expect(await db.categorias.where('tipo').equals('gasto').count()).toBe(9)
    expect(await db.categorias.where('tipo').equals('ingreso').count()).toBe(4)
    expect((await db.metodosPago.toArray()).map((m) => m.nombre)).toContain('Mercado Pago')
  })

  it('no duplica categorías ni medios de pago si ya había (por ejemplo, después de importar)', async () => {
    await db.categorias.add({ ...nuevoBase(), nombre: 'Mía', tipo: 'gasto' })
    await db.metodosPago.add({ ...nuevoBase(), nombre: 'Visa' })
    await inicializar('Juan')
    expect(await db.categorias.count()).toBe(1)
    expect(await db.metodosPago.count()).toBe(1)
  })
})

describe('sumarBilleteras', () => {
  it('suma una sola vez las billeteras que faltan a los métodos que ya había', async () => {
    await db.metodosPago.bulkAdd([
      { ...nuevoBase(), nombre: 'Efectivo' },
      { ...nuevoBase(), nombre: 'mercado pago' },
    ])
    await sumarBilleteras()
    const nombres = (await db.metodosPago.toArray()).map((m) => m.nombre).sort()
    expect(nombres).toEqual(['Arq', 'Efectivo', 'mercado pago', 'Personal Pay'].sort())

    await db.metodosPago.filter((m) => m.nombre === 'Arq').delete()
    await sumarBilleteras()
    expect(await db.metodosPago.count()).toBe(3)
  })

  it('en una instalación sin métodos no agrega nada (los pone inicializar)', async () => {
    await sumarBilleteras()
    expect(await db.metodosPago.count()).toBe(0)
    expect(await getAjuste('billeteras', false)).toBe(true)
  })
})

describe('personaPorNombre', () => {
  it('encuentra a la persona sin distinguir mayúsculas ni acentos, o la crea', async () => {
    const ana = await personaPorNombre('Ana María')
    expect((await personaPorNombre('ana maria')).id).toBe(ana.id)
    expect(await db.personas.count()).toBe(1)
  })

  it('una persona borrada no cuenta: se crea otra', async () => {
    const ana = await personaPorNombre('Ana')
    await db.personas.update(ana.id, { borradoEn: 1 })
    expect((await personaPorNombre('Ana')).id).not.toBe(ana.id)
  })
})

describe('ajustes', () => {
  it('getAjuste devuelve el valor por defecto hasta que se guarda uno', async () => {
    expect(await getAjuste('multimoneda', false)).toBe(false)
    await setAjuste('multimoneda', true)
    expect(await getAjuste('multimoneda', false)).toBe(true)
  })
})
