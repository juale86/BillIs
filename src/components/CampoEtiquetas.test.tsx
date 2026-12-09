import { useState } from 'react'
import { expect, test } from 'vitest'
import { render } from 'vitest-browser-react'
import { userEvent } from 'vitest/browser'
import { CampoEtiquetas } from './CampoEtiquetas'

function ConEstado() {
  const [valor, setValor] = useState<string[]>([])
  return (
    <>
      <CampoEtiquetas valor={valor} onCambio={setValor} todas={['Brasil']} />
      <output>{valor.join('|')}</output>
    </>
  )
}

test('Enter o coma agrega la etiqueta; si ya existe con otra forma ("brasil"), usa la existente', async () => {
  const pantalla = await render(<ConEstado />)
  const campo = pantalla.getByRole('textbox', { name: 'Etiquetas' })
  const elegidas = () => pantalla.getByRole('status').element().textContent

  await campo.click()
  await userEvent.keyboard('#viaje{Enter}')
  await userEvent.keyboard('brasil,')
  await expect.poll(elegidas).toBe('viaje|Brasil')
  await expect.element(campo).toHaveValue('')

  await pantalla.getByRole('button', { name: 'Quitar etiqueta viaje' }).click()
  await expect.poll(elegidas).toBe('Brasil')
})
