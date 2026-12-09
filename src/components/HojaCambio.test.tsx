import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { setAjuste } from '../db/db'
import { CLAVE_COTIZACIONES } from '../lib/conversor'
import { baseNueva, guardados, plano } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { HojaCambio } from './HojaCambio'

beforeEach(async () => {
  await baseNueva()
  // 1 peso = 0,001 dólares: 1 US$ = $ 1.000.
  await setAjuste(CLAVE_COTIZACIONES, { ARS: 0.001 })
})

test('propone lo recibido con la cotización de Ajustes hasta que se escribe, y muestra "1 US$ = $ …"', async () => {
  const pantalla = await render(<ConDatos>{(datos) => <HojaCambio datos={datos} onBorrar={() => {}} onCerrar={() => {}} />}</ConDatos>)
  const cotizacion = () => plano(pantalla.getByText(/^1 US\$ =/).element().textContent!)

  await pantalla.getByLabelText('Monto en USD').fill('100')
  await expect.element(pantalla.getByLabelText('Monto en ARS')).toHaveValue('100.000')
  expect(cotizacion()).toBe('1 US$ = $ 1.000,00')

  await pantalla.getByLabelText('Monto en ARS').fill('95000')
  await expect.poll(cotizacion).toBe('1 US$ = $ 950,00')
  await pantalla.getByRole('button', { name: 'Guardar' }).click()

  await expect.poll(async () => (await guardados()).length).toBe(1)
  const [cambio] = await guardados()
  expect([cambio.tipo, cambio.moneda, cambio.totalCent, cambio.cambio]).toEqual(['cambio', 'USD', 10000, { moneda: 'ARS', totalCent: 9500000 }])
})
