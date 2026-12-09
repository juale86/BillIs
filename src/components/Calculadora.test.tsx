import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { Calculadora } from './Calculadora'

// 1 peso = 0,001 dólares y 1 real = 0,2: 500 pesos son 2,5 reales.
const cotizaciones = { ARS: 0.001, BRL: 0.2, USD: 1 }
const abrir = () => render(<Calculadora cotizaciones={cotizaciones} monedas={['ARS', 'USD', 'BRL']} onCerrar={() => {}} />)

// Lo último queda recordado entre aperturas (variable del módulo): el orden de los tests importa.
test('las teclas arman la cuenta y el resultado se ve mientras se escribe; cerrar recuerda la última cuenta', async () => {
  const pantalla = await abrir()
  for (const t of ['7', '+', '2', '×', '3']) await pantalla.getByRole('button', { name: t, exact: true }).click()
  await expect.element(pantalla.getByText('7+2×3')).toBeVisible()
  await expect.element(pantalla.getByText('= 13')).toBeVisible()

  await pantalla.getByRole('button', { name: '=', exact: true }).click()
  await pantalla.unmount()
  const otra = await abrir()
  await expect.element(otra.getByText('13', { exact: true })).toBeVisible()
})

test('el conversor muestra "500 🇦🇷 ≈ …" y tocando el de la derecha convierte al revés', async () => {
  const pantalla = await abrir()
  await pantalla.getByRole('button', { name: 'Conversor de moneda' }).click()
  for (const t of ['5', '0', '0']) await pantalla.getByRole('button', { name: t, exact: true }).click()
  const pesos = pantalla.getByRole('textbox', { name: 'Monto en Peso argentino' })
  const reales = pantalla.getByRole('textbox', { name: 'Monto convertido en Real brasileño' })
  await expect.element(pesos).toHaveValue('500')
  await expect.element(reales).toHaveValue('2,5')

  await reales.click()
  await pantalla.getByRole('button', { name: 'Borrar todo' }).click()
  for (const t of ['1', '0']) await pantalla.getByRole('button', { name: t, exact: true }).click()
  await expect.element(reales).toHaveValue('10')
  await expect.element(pesos).toHaveValue('2000')
})
