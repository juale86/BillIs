import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { avisar } from '../lib/avisos'
import { Avisos } from './Avisos'

test('un aviso con Deshacer lleva la cuenta regresiva; Deshacer lo hace y la cruz lo cierra', async () => {
  const pantalla = await render(<Avisos />)
  const deshacer = vi.fn()
  avisar('Borraste "Salud"', deshacer)
  const aviso = pantalla.getByRole('status')
  await expect.element(aviso.getByText('Borraste "Salud"')).toBeVisible()
  expect(aviso.element().querySelector('.toast-cuenta-aro')).not.toBeNull()
  await pantalla.getByRole('button', { name: 'Deshacer' }).click()
  expect(deshacer).toHaveBeenCalledOnce()
  await expect.element(aviso).not.toBeInTheDocument()

  avisar('Guardado')
  await expect.element(pantalla.getByText('Guardado')).toBeVisible()
  expect(pantalla.getByRole('status').element().querySelector('.toast-cuenta-aro')).toBeNull()
  await pantalla.getByRole('button', { name: 'Cerrar aviso' }).click()
  await expect.element(pantalla.getByRole('status')).not.toBeInTheDocument()
})

test('deslizado hacia un costado se va; un poco nomás, vuelve a su lugar', async () => {
  const pantalla = await render(<Avisos />)
  avisar('Borraste "Salud"', () => {})
  await expect.element(pantalla.getByRole('status')).toBeVisible()
  const el = pantalla.getByRole('status').element() as HTMLElement
  const arrastrar = (hasta: number) => {
    el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: 100, pointerId: 1 }))
    el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: hasta, pointerId: 1 }))
    el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: hasta, pointerId: 1 }))
  }
  // El aviso dura 6 s: tiene que irse por el deslizado, bastante antes.
  arrastrar(130)
  await expect.poll(() => el.style.transform).toBe('')
  await expect.element(pantalla.getByRole('status')).toBeInTheDocument()
  arrastrar(260)
  await expect.element(pantalla.getByRole('status'), { timeout: 1000 }).not.toBeInTheDocument()
})
