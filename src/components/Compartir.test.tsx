import { expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import type { Lista } from '../lib/listas'
import { Miembros } from './Compartir'

const aprobar = vi.hoisted(() => vi.fn(() => Promise.resolve()))
vi.mock('../lib/firebase-config', () => ({ firebaseConfig: { apiKey: 'test' } }))
vi.mock('../lib/listaCompras', () => ({ aprobar }))

const lista: Lista = {
  id: 'l1',
  nombre: 'Súper',
  duenoUid: 'u-yo',
  duenoNombre: 'Juan',
  miembros: { 'u-yo': 'Juan' },
  miembroUids: ['u-yo'],
  pendientes: { 'u-ana': 'Ana', 'u-beto': 'Beto' },
  cerrada: false,
  cerradaEn: null,
  creadoEn: 0,
}

test('"Solo ver" acepta al que pidió unirse sin ningún permiso; "Aceptar", con los de siempre', async () => {
  const pantalla = await render(<Miembros lista={lista} uid="u-yo" />)
  const fila = (nombre: string) => pantalla.getByRole('listitem').filter({ hasText: nombre })

  await fila('Ana').getByRole('button', { name: 'Solo ver' }).click()
  expect(aprobar).toHaveBeenLastCalledWith(lista, 'u-ana', { agregar: false, comprar: false, editar: false })

  await fila('Beto').getByRole('button', { name: 'Aceptar' }).click()
  expect(aprobar.mock.lastCall).toEqual([lista, 'u-beto'])
})
