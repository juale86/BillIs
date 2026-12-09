import { beforeEach, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { db } from '../db/db'
import type { Movimiento } from '../db/types'
import { baseNueva, guardados, metodo, mov, persona, plano } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { Pagar } from './Pagar'

const visa = metodo('Visa', { tipo: 'credito' })
const efectivo = metodo('Efectivo', { tipo: 'efectivo' })
const ana = persona('Ana')
const visaAna = metodo('Visa Ana', { tipo: 'credito', titularId: ana.id })

beforeEach(async () => {
  await baseNueva()
  await db.metodosPago.clear()
  await db.metodosPago.bulkAdd([visa, efectivo, visaAna])
  await db.personas.add(ana)
})

/** Pagar con los gastos guardados en la base; devuelve la pantalla y el espía de onPagado. */
async function abrir(gastos: Movimiento[], enCurso = true) {
  await db.movimientos.bulkAdd(gastos)
  const onPagado = vi.fn()
  const pantalla = await render(
    <ConDatos>{(datos) => <Pagar datos={datos} enCurso={enCurso} gastos={gastos} onCerrar={() => {}} onPagado={onPagado} />}</ConDatos>,
  )
  return { pantalla, onPagado }
}

const compra = () => [mov({ descripcion: 'Pan', totalCent: 100000 }), mov({ descripcion: 'Queso', totalCent: 50000 })]

test('las cuotas aparecen solo con tarjeta de crédito', async () => {
  const { pantalla } = await abrir(compra())
  const metodoPago = pantalla.getByRole('combobox', { name: 'Método de pago' })
  await expect.element(pantalla.getByRole('textbox', { name: 'Cuotas' })).not.toBeInTheDocument()

  await metodoPago.selectOptions('Efectivo')
  await expect.element(pantalla.getByRole('textbox', { name: 'Cuotas' })).not.toBeInTheDocument()

  await metodoPago.selectOptions('Visa')
  await pantalla.getByRole('textbox', { name: 'Cuotas' }).fill('3')
  await expect.element(pantalla.getByText('3 cuotas de $ 500,00')).toBeVisible()
})

test('el valor de la cuota calcula el total financiado y el interés, y se guarda repartido entre los productos', async () => {
  const { pantalla, onPagado } = await abrir(compra())
  await pantalla.getByRole('combobox', { name: 'Método de pago' }).selectOptions('Visa')
  await pantalla.getByRole('textbox', { name: 'Cuotas' }).fill('3')
  await pantalla.getByRole('textbox', { name: 'Valor de cada cuota' }).fill('600')
  await expect.element(pantalla.getByRole('textbox', { name: 'Total financiado' })).toHaveValue('1.800')
  await expect.element(pantalla.getByText(/interés 20%/)).toBeVisible()

  await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()
  await expect.poll(() => onPagado.mock.calls[0]?.[0]).toBeDefined()
  expect(plano(onPagado.mock.calls[0][0])).toBe('Pagado $ 1.800,00 con Visa en 3 cuotas')
  const porProducto = Object.fromEntries((await guardados()).map((g) => [g.descripcion, [g.totalCent, g.cuotas]]))
  expect(porProducto).toEqual({
    Pan: [120000, { cantidad: 3, precioContadoCent: 100000 }],
    Queso: [60000, { cantidad: 3, precioContadoCent: 50000 }],
  })
})

test('una compra en dólares también se paga en cuotas', async () => {
  const { pantalla, onPagado } = await abrir([mov({ descripcion: 'Auriculares', totalCent: 30000, moneda: 'USD' })])
  await pantalla.getByRole('combobox', { name: 'Método de pago' }).selectOptions('Visa')
  await pantalla.getByRole('textbox', { name: 'Cuotas' }).fill('3')
  await expect.element(pantalla.getByText(/^3 cuotas de US\$\s100,00$/)).toBeVisible()

  await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()
  await expect.poll(() => onPagado.mock.calls[0]?.[0]).toBeDefined()
  expect((await guardados())[0].cuotas).toEqual({ cantidad: 3 })
})

test('la tarjeta de otra persona la pone de pagadora y volver a otro método la saca', async () => {
  const { pantalla } = await abrir(compra())
  const pagador = pantalla.getByRole('combobox', { name: /^Pagador/ })
  await pantalla.getByRole('combobox', { name: 'Método de pago' }).selectOptions('Visa Ana (Ana)')
  await expect.element(pagador).toHaveValue('Ana')
  expect(plano(pantalla.getByText(/^Le debés/).element().textContent!)).toBe('Le debés $ 1.500,00 a Ana')

  await pantalla.getByRole('combobox', { name: 'Método de pago' }).selectOptions('Efectivo')
  await expect.element(pagador).toHaveValue('Juan')
})

test('"Mitad" con otro pagador calcula lo que le debés con el total de la compra', async () => {
  const { pantalla, onPagado } = await abrir(compra())
  await pantalla.getByRole('combobox', { name: /^Pagador/ }).selectOptions('Ana')
  await pantalla.getByRole('button', { name: 'Mitad' }).click()
  await expect.poll(() => plano(pantalla.getByText(/^Le debés/).element().textContent!)).toBe('Le debés $ 750,00 a Ana')

  await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()
  await expect.poll(() => onPagado.mock.calls[0]?.[0]).toBeDefined()
  expect(plano(onPagado.mock.calls[0][0])).toBe('Pagó Ana $ 1.500,00')
  const porProducto = Object.fromEntries((await guardados()).map((g) => [g.descripcion, [g.pagadorId, g.miParteCent]]))
  expect(porProducto).toEqual({ Pan: [ana.id, 50000], Queso: [ana.id, 25000] })
})

test('confirmar el pago de una factura la deja pagada', async () => {
  const factura = mov({ descripcion: 'Luz', totalCent: 2000000, porPagar: true })
  const { pantalla, onPagado } = await abrir([factura], false)
  await expect.element(pantalla.getByRole('heading', { name: 'Pagar' })).toBeVisible()
  await pantalla.getByRole('combobox', { name: 'Método de pago' }).selectOptions('Efectivo')
  await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()

  await expect.poll(() => onPagado.mock.calls[0]?.[0]).toBeDefined()
  expect(plano(onPagado.mock.calls[0][0])).toBe('Factura pagada: $ 20.000,00 con Efectivo')
  const [pagada] = await guardados()
  expect(pagada.porPagar).toBeUndefined()
  expect(pagada.metodoPagoId).toBe(efectivo.id)
})
