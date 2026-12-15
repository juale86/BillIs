import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { guardarInicio, leerInicio } from './lib/inicio'
import App from './App'
import { Dialogos } from './components/Dialogos'
import { db } from './db/db'
import type { ItemLista } from './lib/listas'
import { baseNueva, guardados, mov } from './test/fabricas'
import './index.css'

// Firebase queda afuera: las escrituras de la lista son espías, y la pantalla de listas es un botón
// que compra un ítem como lo haría la lista de verdad.
const lc = vi.hoisted(() => ({
  comprarItem: vi.fn(async () => {}),
  volverAPendiente: vi.fn(async () => {}),
  cerrarAlPagar: vi.fn(async () => null),
}))
vi.mock('./lib/firebase-config', () => ({ firebaseConfig: { apiKey: 'test' } }))
vi.mock('./lib/listaCompras', () => lc)
vi.mock('./components/CompradosDeOtros', () => ({ default: () => null }))
vi.mock('./screens/Lista', () => ({
  default: ({ onComprar }: { onComprar: (listaId: string, item: ItemLista) => void }) => (
    <button
      onClick={() =>
        onComprar('L1', {
          id: 'i1',
          nombre: 'Yerba',
          cantidad: '2',
          marca: 'Playadito',
          comprado: false,
          agregadoPorUid: 'u-ana',
          agregadoPor: 'Ana',
          moneda: 'ARS',
          creadoEn: 0,
          modificadoEn: 0,
        } as ItemLista)
      }
    >
      Comprar Yerba
    </button>
  ),
}))

beforeEach(async () => {
  Object.values(lc).forEach((f) => f.mockClear())
  history.replaceState(null, '', location.pathname)
  await baseNueva()
  // Como un teléfono que eligió abrir en "Nuevo movimiento" (sin elegir aparecen los botones de inicio).
  guardarInicio('movimiento')
})

/** La app como en main.tsx; arranca en el formulario de gasto, como el ícono del teléfono. */
async function abrir() {
  return render(
    <>
      <App />
      <Dialogos />
    </>,
  )
}

/** Montos con el espacio duro de Intl ("$ 1.200"). */
const monto = (s: string) => new RegExp(s.replace(/[$.]/g, (c) => `\\${c}`).replaceAll(' ', '\\s'))

describe('App', () => {
  test('sin elegir qué abrir muestra los botones; "Al abrir" lo recuerda y Calculadora la abre', async () => {
    guardarInicio(null)
    const pantalla = await abrir()
    await pantalla.getByRole('radio', { name: 'Abrir siempre en Calculadora' }).click()
    expect(leerInicio()).toBe('calculadora')
    await expect.element(pantalla.getByText(/La próxima vez la app abre directo en Calculadora/)).toBeVisible()
    await pantalla.getByRole('button', { name: 'Calculadora' }).click()
    await expect.element(pantalla.getByRole('button', { name: 'Calculadora' })).toHaveAttribute('aria-current', 'true')
  })

  test('arranca en el formulario de gasto; al cerrarlo se ven Movimientos y las pestañas', async () => {
    const pantalla = await abrir()
    await expect.element(pantalla.getByLabelText('Producto')).toBeVisible()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await expect.element(pantalla.getByRole('button', { name: 'Movimientos' })).toHaveAttribute('aria-current', 'true')
    await expect.element(pantalla.getByLabelText('Nuevo gasto')).toBeVisible()
  })

  test('guardar y pagar abre Pagar; al confirmar avisa lo pagado y el botón Pagar desaparece', async () => {
    const pantalla = await abrir()
    await pantalla.getByLabelText('Producto').fill('Leche')
    await pantalla.getByLabelText('Precio').fill('1200')
    await pantalla.getByRole('button', { name: 'Guardar y pagar' }).click()
    await expect.element(pantalla.getByRole('dialog', { name: 'Pagar compra' })).toBeVisible()
    await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()
    await expect.element(pantalla.getByText(monto('Pagado $ 1.200,00'))).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: /^Pagar/ })).not.toBeInTheDocument()
    expect(lc.cerrarAlPagar).not.toHaveBeenCalled()
  })

  test('borrar desde el formulario avisa con Deshacer, y deshacer lo devuelve', async () => {
    await db.movimientos.add(mov({ descripcion: 'Pan', fecha: Date.now() }))
    const pantalla = await abrir()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: /^Pan −/ }).click()
    await pantalla.getByRole('button', { name: 'Borrar movimiento' }).click()
    await expect.poll(guardados).toHaveLength(0)
    await expect.element(pantalla.getByText('Movimiento borrado')).toBeVisible()
    await pantalla.getByRole('button', { name: 'Deshacer' }).click()
    await expect.poll(guardados).toHaveLength(1)
    await expect.element(pantalla.getByRole('button', { name: /^Pan −/ })).toBeVisible()
  })

  test('comprar desde la lista abre el gasto con el ítem; al guardar se tilda en la lista y al pagar la lista se cierra', async () => {
    const pantalla = await abrir()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: 'Listas' }).click()
    await pantalla.getByRole('button', { name: 'Comprar Yerba' }).click()
    await expect.element(pantalla.getByLabelText('Producto')).toHaveValue('Yerba')
    await expect.element(pantalla.getByLabelText('Cantidad')).toHaveValue('2')
    await pantalla.getByLabelText('Precio unitario').fill('1500')
    await pantalla.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect.poll(() => lc.comprarItem.mock.calls.length).toBe(1)
    expect(lc.comprarItem).toHaveBeenCalledWith('L1', 'i1', 'Juan', expect.objectContaining({ cantidad: 2, totalCent: 300000 }))
    await pantalla.getByRole('button', { name: monto('Pagar $ 3.000,00') }).click()
    await pantalla.getByRole('button', { name: 'Confirmar pago' }).click()
    await expect.poll(() => lc.cerrarAlPagar.mock.calls).toEqual([['L1']])
  })

  test('borrar un gasto de la lista lo vuelve a pendiente, y deshacer lo tilda de nuevo', async () => {
    await db.movimientos.add(mov({ descripcion: 'Pan', fecha: Date.now(), listaItem: { listaId: 'L1', itemId: 'i9' } }))
    const pantalla = await abrir()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: /^Pan −/ }).click()
    await pantalla.getByRole('button', { name: 'Borrar movimiento' }).click()
    await expect.poll(() => lc.volverAPendiente.mock.calls).toEqual([['L1', 'i9']])
    await pantalla.getByRole('button', { name: 'Deshacer' }).click()
    await expect.poll(() => lc.comprarItem.mock.calls.length).toBe(1)
    expect(lc.comprarItem).toHaveBeenCalledWith('L1', 'i9', 'Juan', expect.objectContaining({ descripcion: 'Pan', totalCent: 100000 }))
  })

  test('una factura que vence mañana aparece en Alertas y Pagar la abre', async () => {
    const manana = new Date()
    manana.setDate(manana.getDate() + 1)
    await db.movimientos.add(mov({ descripcion: 'Luz', porPagar: true, fecha: manana.getTime(), compraId: 'f1' }))
    const pantalla = await abrir()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: /^Alertas/ }).click()
    await expect.element(pantalla.getByText(/Luz vence mañana/)).toBeVisible()
    await pantalla.getByRole('list', { name: 'Alertas' }).getByRole('button', { name: 'Pagar' }).click()
    await expect.element(pantalla.getByRole('dialog', { name: 'Pagar compra' })).toBeVisible()
  })

  test('con la calculadora abierta se marca solo ella, y tocar otra pestaña la cierra', async () => {
    const pantalla = await abrir()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: 'Calculadora' }).click()
    await expect.element(pantalla.getByRole('dialog', { name: 'Calculadora' })).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: 'Movimientos' })).toHaveAttribute('aria-current', 'false')
    await pantalla.getByRole('button', { name: 'Resumen' }).click()
    await expect.element(pantalla.getByRole('dialog', { name: 'Calculadora' })).not.toBeInTheDocument()
    await expect.element(pantalla.getByRole('button', { name: 'Resumen' })).toHaveAttribute('aria-current', 'true')
  })
})
