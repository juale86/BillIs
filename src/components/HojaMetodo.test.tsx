import { beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { db } from '../db/db'
import { baseNueva, persona } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { HojaMetodo } from './HojaMetodo'

const ana = persona('Ana')
beforeEach(async () => {
  await baseNueva()
  await db.personas.add(ana)
})

test('"De quién es la tarjeta" aparece solo para débito y crédito, y se guarda', async () => {
  const pantalla = await render(<ConDatos>{(datos) => <HojaMetodo datos={datos} onCerrar={() => {}} />}</ConDatos>)
  const tipo = pantalla.getByRole('combobox', { name: /^Tipo/ })
  const titular = pantalla.getByText('De quién es la tarjeta')
  await expect.element(titular).toBeVisible()

  await tipo.selectOptions('Efectivo')
  await expect.element(titular).not.toBeInTheDocument()
  await tipo.selectOptions('Transferencia')
  await expect.element(titular).not.toBeInTheDocument()

  await tipo.selectOptions('Débito')
  await pantalla.getByRole('combobox', { name: /^De quién es la tarjeta/ }).selectOptions('Ana')
  await pantalla.getByLabelText('Nombre').fill('Débito Ana')
  await pantalla.getByRole('button', { name: 'Guardar' }).click()

  await expect.poll(() => db.metodosPago.filter((m) => m.nombre === 'Débito Ana').first()).toMatchObject({ tipo: 'debito', titularId: ana.id })
})
