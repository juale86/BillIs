import { afterEach, beforeEach, expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { db, getAjuste } from '../db/db'
import { registrarAvisos, type Aviso } from '../lib/avisos'
import { CLAVE_ETIQUETAS, CLAVE_FIJA } from '../lib/etiquetas'
import { CLAVE_GRUPOS, type Grupo } from '../lib/grupos'
import { baseNueva } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { Ajustes } from './Ajustes'

// El aviso de abajo lo muestra App: acá se guarda el último para tocar su Deshacer.
let aviso: Aviso | null = null
beforeEach(async () => {
  aviso = null
  registrarAvisos((a) => (aviso = a))
  await baseNueva()
})
afterEach(() => registrarAvisos(null))

async function abrir() {
  return render(<ConDatos>{(datos) => <Ajustes datos={datos} onRespaldo={() => {}} />}</ConDatos>)
}

const vivas = async () => (await db.categorias.toArray()).filter((c) => !c.borradoEn).map((c) => c.nombre)

test('borrar una categoría no pide confirmar y Deshacer la devuelve', async () => {
  const pantalla = await abrir()
  const fila = pantalla.getByRole('listitem').filter({ hasText: 'Salud' })
  await fila.getByRole('button', { name: 'Borrar' }).click()
  await expect.element(fila).not.toBeInTheDocument()
  expect(await vivas()).not.toContain('Salud')
  expect(aviso?.texto).toBe('Borraste "Salud"')

  aviso!.deshacer!()
  await expect.element(pantalla.getByText('Salud')).toBeVisible()
})

test('un grupo borrado vuelve a su lugar con Deshacer', async () => {
  const pantalla = await abrir()
  await pantalla.getByRole('listitem').filter({ hasText: 'Bebidas' }).getByRole('button', { name: 'Borrar' }).click()
  await expect.poll(async () => (await getAjuste<Grupo[]>(CLAVE_GRUPOS, [])).map((g) => g.id)).not.toContain('bebidas')

  aviso!.deshacer!()
  await expect.poll(async () => (await getAjuste<Grupo[]>(CLAVE_GRUPOS, [])).map((g) => g.id).slice(0, 3)).toEqual(['almacen', 'bebidas', 'frescos'])
})

test('una etiqueta nueva se renombra y se fija para los gastos nuevos', async () => {
  const pantalla = await abrir()
  await pantalla.getByRole('button', { name: '+ Agregar' }).nth(3).click()
  await pantalla.getByRole('textbox', { name: 'Nueva etiqueta' }).fill('Brasil')
  await pantalla.getByRole('button', { name: 'Crear' }).click()
  await expect.element(pantalla.getByText('Brasil')).toBeVisible()

  await pantalla.getByRole('listitem').filter({ hasText: 'Brasil' }).getByRole('button', { name: 'Renombrar' }).click()
  await pantalla.getByRole('textbox', { name: 'Renombrar "Brasil"' }).fill('Brasil 2027')
  await pantalla.getByRole('alertdialog').getByRole('button', { name: 'Renombrar' }).click()
  await expect.poll(() => getAjuste<string[]>(CLAVE_ETIQUETAS, [])).toEqual(['Brasil 2027'])

  await pantalla.getByRole('button', { name: 'Fijar Brasil 2027 en cada gasto nuevo' }).click()
  await expect.poll(() => getAjuste(CLAVE_FIJA, null)).toBe('Brasil 2027')
  await expect.element(pantalla.getByRole('button', { name: 'Dejar de fijar Brasil 2027' })).toHaveAttribute('aria-pressed', 'true')
})
