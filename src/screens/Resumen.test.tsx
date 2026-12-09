import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { db, setAjuste } from '../db/db'
import type { Movimiento } from '../db/types'
import { claveMes } from '../lib/calculos'
import { baseNueva, mov, persona, plano } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { Resumen } from './Resumen'

beforeEach(baseNueva)

// El mes actual y el anterior, corra cuando corra el test.
const hoy = new Date()
const mes = claveMes(hoy.getTime())
const esteMes = new Date(hoy.getFullYear(), hoy.getMonth(), 10, 12).getTime()
const anterior = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 10, 12).getTime()
const nombreAnterior = new Date(anterior).toLocaleDateString('es-AR', { month: 'long' })

async function abrir(movs: Movimiento[]) {
  await db.movimientos.bulkAdd(movs)
  return render(<ConDatos>{(datos) => <Resumen datos={datos} mes={mes} setMes={() => {}} />}</ConDatos>)
}

test('compara con el mes anterior y la barra se pone roja al pasarse del presupuesto', async () => {
  const almacen = (await db.categorias.toArray()).find((c) => c.nombre === 'Almacén')!
  await setAjuste('presupuestos', { [almacen.id]: 100000 })
  const pantalla = await abrir([
    mov({ fecha: anterior, totalCent: 100000, categoriaId: almacen.id }),
    mov({ fecha: esteMes, totalCent: 128000, categoriaId: almacen.id }),
  ])

  await expect.element(pantalla.getByText(`+28% vs ${nombreAnterior}`, { exact: true })).toBeVisible()
  const fila = pantalla.getByRole('button', { name: 'Presupuesto de Almacén' })
  await expect.poll(() => plano(fila.element().textContent!)).toContain('te pasaste $ 280,00 de $ 1.000,00')
  expect(fila.element().querySelector('.barra .pasado')).not.toBeNull()
})

test('Saldos aparece solo si alguien te debe o le debés', async () => {
  const ana = persona('Ana')
  await db.personas.add(ana)
  const pantalla = await abrir([mov({ fecha: esteMes })])
  await expect.element(pantalla.getByText('Gastos')).toBeVisible()
  expect(pantalla.getByText('Saldos con personas').query()).toBeNull()

  // Pagó Ana y te toca la mitad: le debés $ 500.
  await db.movimientos.add(mov({ fecha: esteMes, pagadorId: ana.id, parte: { modo: 'mitad' }, miParteCent: 50000 }))
  await expect.element(pantalla.getByText('Saldos con personas')).toBeVisible()
  const filaAna = pantalla.getByRole('listitem').filter({ hasText: 'Ana' })
  await expect.poll(() => plano(filaAna.element().textContent!)).toMatch(/le debés\$ 500,00/)
})
