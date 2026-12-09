import type { ComponentProps } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { db, nuevoBase, setAjuste, uuid } from '../db/db'
import type { GastoCargado, Movimiento } from '../db/types'
import { claveMes } from '../lib/calculos'
import { CLAVE_FIJA } from '../lib/etiquetas'
import { baseNueva, guardados, mov, plano } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { FormMovimiento } from './FormMovimiento'

beforeEach(baseNueva)

type Props = ComponentProps<typeof FormMovimiento>

/** Abre el formulario con los datos de la base, como lo abre App. */
async function abrir(props: Partial<Props> = {}) {
  const onCerrar = vi.fn()
  const onPagar = vi.fn()
  const pantalla = await render(
    <ConDatos>{(datos) => <FormMovimiento datos={datos} tipoInicial="gasto" onCerrar={onCerrar} onPagar={onPagar} {...props} />}</ConDatos>,
  )
  return { pantalla, onCerrar, onPagar }
}

/** Montos con el espacio duro de Intl ("$ 4.500"). */
const monto = (s: string) => new RegExp(s.replace(/[$.]/g, (c) => `\\${c}`).replaceAll(' ', '\\s'))

describe('cargar un gasto', () => {
  test('con cantidad mayor que 1, el total aparece debajo y es precio por cantidad', async () => {
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Yerba')
    await pantalla.getByLabelText('Precio').fill('1500')
    await pantalla.getByLabelText('Cantidad').fill('3')
    await expect.element(pantalla.getByText(monto('Total $ 4.500'))).toBeVisible()
    await expect.element(pantalla.getByLabelText('Precio unitario')).toBeVisible()
  })

  test('la promo 3x2 sugiere llevar 3 y muestra cuánto ahorrás', async () => {
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Gaseosa')
    await pantalla.getByLabelText('Precio').fill('1000')
    await pantalla.getByText('+ Promo').click()
    await pantalla.getByRole('combobox', { name: /^Promo/ }).selectOptions('nxm')
    await expect.element(pantalla.getByLabelText('Cantidad')).toHaveValue('3')
    await expect.element(pantalla.getByText(monto('ahorrás $ 1.000'))).toBeVisible()
  })

  test('un producto ya comprado trae su último precio y su categoría', async () => {
    const almacen = (await db.categorias.toArray()).find((c) => c.nombre === 'Almacén')!
    await db.movimientos.add(mov({ descripcion: 'Yerba', precioUnitCent: 250000, totalCent: 250000, categoriaId: almacen.id }))
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Yerba')
    await pantalla.getByLabelText('Producto').click()
    await pantalla.getByLabelText('Precio').click()
    await expect.element(pantalla.getByLabelText('Precio')).toHaveValue('2.500')
    await expect.element(pantalla.getByLabelText('Categoría')).toHaveValue(almacen.id)
  })

  test('el primer gasto de una compra se guarda con "Guardar y pagar" y abre Pagar', async () => {
    const { pantalla, onPagar } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Leche')
    await pantalla.getByLabelText('Precio').fill('1200')
    await pantalla.getByRole('button', { name: 'Guardar y pagar' }).click()
    await expect.poll(guardados).toHaveLength(1)
    const [g] = await guardados()
    expect(g).toMatchObject({ descripcion: 'Leche', totalCent: 120000, moneda: 'ARS' })
    expect(onPagar).toHaveBeenCalledWith(g.compraId)
  })

  test('un producto ya comprado muestra sus precios anteriores, con el más barato y cuánto subió', async () => {
    await db.movimientos.bulkAdd([
      mov({ descripcion: 'Yerba', precioUnitCent: 200000, fecha: new Date(2026, 9, 1).getTime(), lugar: 'Coto' }),
      mov({ descripcion: 'Yerba', precioUnitCent: 250000, fecha: new Date(2026, 10, 1).getTime(), lugar: 'Día' }),
    ])
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('yerba')
    await pantalla.getByRole('button', { name: 'Precios anteriores (2)' }).click()
    const hoja = pantalla.getByRole('dialog', { name: 'Precios anteriores' })
    const resumen = hoja.getByText(/^Más barato/)
    await expect.element(resumen).toBeVisible()
    expect(plano(resumen.element().textContent!)).toBe('Más barato $ 2.000,00 (01/10/26 · Coto) · Subió 25% desde la primera vez')
    // De la más nueva a la más vieja: fecha · lugar y el precio.
    expect(hoja.getByRole('listitem').elements().map((li) => plano(li.textContent!))).toEqual(['01/11/26 · Día$ 2.500,00', '01/10/26 · Coto$ 2.000,00'])
  })

  test('la etiqueta fija viene puesta en un gasto nuevo', async () => {
    await setAjuste(CLAVE_FIJA, 'Brasil')
    const { pantalla } = await abrir()
    await expect.element(pantalla.getByRole('button', { name: 'Quitar etiqueta Brasil' })).toBeVisible()
  })

  test('falta el precio: avisa y no guarda', async () => {
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Leche')
    await pantalla.getByRole('button', { name: 'Guardar y pagar' }).click()
    await expect.element(pantalla.getByText('Falta el precio')).toBeVisible()
    expect(await guardados()).toHaveLength(0)
  })

  test('cerrar con algo escrito pide confirmar antes de descartar', async () => {
    const { pantalla, onCerrar } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Leche')
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: 'Cancelar' }).click()
    expect(onCerrar).not.toHaveBeenCalled()
    await pantalla.getByLabelText('Cerrar sin guardar').click()
    await pantalla.getByRole('button', { name: 'Descartar' }).click()
    expect(onCerrar).toHaveBeenCalled()
  })
})

describe('facturas', () => {
  test('una factura en 3 cuotas se guarda por pagar, una por mes', async () => {
    const { pantalla } = await abrir()
    await pantalla.getByLabelText('Producto').fill('Plan AFIP')
    await pantalla.getByLabelText('Precio').fill('20000')
    await pantalla.getByText('Factura por pagar').click()
    await pantalla.getByLabelText('Cuotas de la factura').fill('3')
    await pantalla.getByLabelText('Número de factura').fill('0001-55')
    await expect.element(pantalla.getByRole('button', { name: 'Guardar y pagar' })).not.toBeInTheDocument()
    await pantalla.getByRole('button', { name: 'Guardar factura' }).click()
    await expect.poll(guardados).toHaveLength(3)
    const cuotas = await guardados()
    expect(cuotas.map((c) => c.factura?.cuota)).toEqual([1, 2, 3])
    expect(cuotas.every((c) => c.porPagar && c.nroFactura === '0001-55' && c.totalCent === 2000000)).toBe(true)
    const meses = cuotas.map((c) => claveMes(c.fecha))
    expect(new Set(meses).size).toBe(3)
  })

  /** Tres cuotas de $20.000 ya guardadas; devuelve la primera. */
  async function tresCuotas(): Promise<Movimiento> {
    const serieId = uuid()
    const fecha = new Date(2026, 0, 31, 12).getTime()
    const cuotas = [1, 2, 3].map((cuota) =>
      mov({
        ...nuevoBase(),
        descripcion: 'Plan AFIP',
        precioUnitCent: 2000000,
        totalCent: 2000000,
        fecha: new Date(2026, cuota - 1, cuota === 2 ? 28 : 31, 12).getTime(),
        compraId: uuid(),
        porPagar: true,
        factura: { serieId, cuota, de: 3 },
      }),
    )
    await db.movimientos.bulkAdd(cuotas)
    expect(cuotas[0].fecha).toBe(fecha)
    return cuotas[0]
  }

  test.each([
    ['Solo esta', [2500000, 2000000, 2000000]],
    ['Esta y las siguientes', [2500000, 2500000, 2500000]],
  ])('al cambiar el monto de la primera cuota, "%s"', async (boton, esperado) => {
    const primera = await tresCuotas()
    const { pantalla } = await abrir({ editando: primera })
    await pantalla.getByLabelText('Precio').fill('25000')
    await pantalla.getByRole('button', { name: 'Guardar cambios' }).click()
    await expect.element(pantalla.getByText('Las cuotas 2 a 3 de 3.')).toBeVisible()
    await pantalla.getByRole('button', { name: boton }).click()
    await expect.poll(async () => (await guardados()).map((c) => c.totalCent)).toEqual(esperado)
  })
})

describe('corregir lo que compró otro', () => {
  const carga: GastoCargado = {
    descripcion: 'Leche',
    marca: null,
    cantidad: 1,
    precioUnitCent: 150000,
    promo: null,
    totalCent: 150000,
    moneda: 'ARS',
    fecha: new Date(2026, 10, 15, 12).getTime(),
    lugar: 'Coto',
    comentario: null,
    categoria: null,
    cargadoEn: 0,
  }

  test('debajo del campo cambiado se ve lo que había cargado la otra persona, y se guarda en la lista', async () => {
    const onGuardar = vi.fn()
    const correccion = { quien: 'Beto', actual: carga, original: carga, corregidoPor: null, corregidoEn: null, sinMonto: false, onGuardar }
    const { pantalla } = await abrir({ correccion })
    await expect.element(pantalla.getByText('Corregir lo que compró Beto')).toBeVisible()
    await pantalla.getByLabelText('Precio').fill('1200')
    await expect.element(pantalla.getByText(/Precio que cargó Beto/)).toBeVisible()
    await pantalla.getByRole('button', { name: 'Guardar corrección' }).click()
    expect(onGuardar).toHaveBeenCalledWith(expect.objectContaining({ precioUnitCent: 120000, totalCent: 120000 }))
    expect(await guardados()).toHaveLength(0)
  })
})
