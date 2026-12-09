import { useState } from 'react'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { db } from '../db/db'
import type { Movimiento } from '../db/types'
import type { Otros } from '../components/CompradosDeOtros'
import { claveMes, nombreMes } from '../lib/calculos'
import { SIN_FILTROS_MOV } from '../lib/filtrosMov'
import type { ItemLista } from '../lib/listas'
import { baseNueva, guardados, mov } from '../test/fabricas'
import { ConDatos } from '../test/ConDatos'
import { Movimientos } from './Movimientos'

// Lo de otros miembros llega de Firebase por CompradosDeOtros: acá se reemplaza por datos fijos.
const otros = vi.hoisted(() => ({ actual: null as Otros | null }))
vi.mock('../lib/firebase-config', () => ({ firebaseConfig: { apiKey: 'test' } }))
vi.mock('../components/CompradosDeOtros', async () => {
  const { useEffect } = await import('react')
  function CompradosDeOtrosFijos({ onCambio }: { onCambio: (o: Otros) => void }) {
    useEffect(() => {
      if (otros.actual) onCambio(otros.actual)
    }, [onCambio])
    return null
  }
  return { default: CompradosDeOtrosFijos }
})

beforeEach(async () => {
  otros.actual = null
  await baseNueva()
})

// Fechas del mes actual, para que entren en "Un año" corra cuando corra el test.
const hoy = new Date()
const mes = claveMes(hoy.getTime())
const el = (d: number, h = 12) => new Date(hoy.getFullYear(), hoy.getMonth(), d, h).getTime()

/** Montos con el espacio duro de Intl ("$ 1.500"). */
const monto = (s: string) => new RegExp(s.replace(/[$.()]/g, (c) => `\\${c}`).replaceAll(' ', '\\s'))

const item = (c: Partial<ItemLista>): ItemLista => ({
  id: 'i',
  nombre: 'Algo',
  cantidad: null,
  marca: null,
  comprado: true,
  agregadoPorUid: 'u-ana',
  agregadoPor: 'Ana',
  compradoPorUid: 'u-ana',
  compradoPor: 'Ana',
  montoCent: null,
  moneda: 'ARS',
  creadoEn: el(5),
  modificadoEn: el(5),
  ...c,
})

/** La pantalla con los datos de la base y los filtros en estado, como en App. */
async function abrir(movs: Movimiento[], { buscando = false } = {}) {
  await db.movimientos.bulkAdd(movs)
  const onCorregir = vi.fn()
  function Pantalla() {
    const [filtros, setFiltros] = useState(SIN_FILTROS_MOV)
    const [elMes, setMes] = useState(mes)
    return (
      <ConDatos>
        {(datos) => (
          <Movimientos
            datos={datos}
            mes={elMes}
            setMes={setMes}
            onEditar={() => {}}
            onBorrar={() => {}}
            onPagar={() => {}}
            compraEnCurso={null}
            buscando={buscando}
            acciones={null}
            filtros={filtros}
            setFiltros={setFiltros}
            onCorregir={onCorregir}
          />
        )}
      </ConDatos>
    )
  }
  const pantalla = await render(<Pantalla />)
  return { pantalla, onCorregir }
}

describe('compras', () => {
  test('la última compra se ve abierta y las anteriores plegadas con su total; tocar una la abre', async () => {
    const { pantalla } = await abrir([
      mov({ descripcion: 'Leche', totalCent: 100000, compraId: 'a', lugar: 'Coto', fecha: el(2, 10) }),
      mov({ descripcion: 'Pan', totalCent: 50000, compraId: 'a', lugar: 'Coto', fecha: el(2, 11) }),
      mov({ descripcion: 'Yerba', totalCent: 250000, compraId: 'b', lugar: 'Día', fecha: el(3) }),
    ])
    await expect.element(pantalla.getByRole('button', { name: 'Plegar Día' })).toBeVisible()
    await expect.element(pantalla.getByText('Yerba')).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: 'Desplegar Coto' })).toBeVisible()
    await expect.element(pantalla.getByText(monto('$ 1.500'))).toBeVisible()
    await expect.element(pantalla.getByText('Leche')).not.toBeInTheDocument()

    await pantalla.getByRole('button', { name: 'Desplegar Coto' }).click()
    await expect.element(pantalla.getByText('Leche')).toBeVisible()
    await expect.element(pantalla.getByText('Pan')).toBeVisible()
  })
  test('las flechas del mes saltan solo entre meses con movimientos', async () => {
    const haceTres = new Date(hoy.getFullYear(), hoy.getMonth() - 3, 10, 12).getTime()
    const { pantalla } = await abrir([mov({ fecha: el(2) }), mov({ fecha: haceTres })])
    const anterior = pantalla.getByRole('button', { name: 'Mes anterior' })
    await anterior.click()
    await expect.element(pantalla.getByText(nombreMes(mes - 3))).toBeVisible()
    await expect.element(anterior).toBeDisabled()
    await pantalla.getByRole('button', { name: 'Mes siguiente' }).click()
    await expect.element(pantalla.getByText(nombreMes(mes))).toBeVisible()
  })
})

describe('buscar', () => {
  test('el período arranca en "Un año"; un filtro aplicado queda con ✕ y quitarlo vuelve a mostrar todo', async () => {
    const { pantalla } = await abrir(
      [mov({ descripcion: 'Leche', fecha: el(2) }), mov({ tipo: 'ingreso', descripcion: 'Aguinaldo', totalCent: 5000000, fecha: el(3) })],
      { buscando: true },
    )
    await expect.element(pantalla.getByRole('button', { name: 'Un año' })).toHaveAttribute('aria-pressed', 'true')
    await expect.element(pantalla.getByText('Aguinaldo')).toBeVisible()

    await pantalla.getByRole('button', { name: 'Gastos', exact: true }).click()
    await expect.element(pantalla.getByRole('button', { name: 'Quitar filtro Gastos' })).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: 'Gastos', exact: true })).not.toBeInTheDocument()
    await expect.element(pantalla.getByText('Aguinaldo')).not.toBeInTheDocument()
    await expect.element(pantalla.getByText(monto('1 resultado en el último año, gastaste $ 1.000,00 (tu parte)'))).toBeVisible()

    await pantalla.getByRole('button', { name: 'Quitar filtro Gastos' }).click()
    await expect.element(pantalla.getByText('Aguinaldo')).toBeVisible()
  })

  test('"Otros" de gastos y de ingresos se distinguen en los chips; filtrando por tipo, vuelve a ser "Otros"', async () => {
    const { pantalla } = await abrir([mov({ descripcion: 'Leche', fecha: el(2) })], { buscando: true })
    await expect.element(pantalla.getByRole('button', { name: 'Otros (gastos)' })).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: 'Otros (ingresos)' })).toBeVisible()

    await pantalla.getByRole('button', { name: 'Otros (ingresos)' }).click()
    await expect.element(pantalla.getByRole('button', { name: 'Quitar filtro Otros (ingresos)' })).toBeVisible()
    await pantalla.getByRole('button', { name: 'Quitar filtro Otros (ingresos)' }).click()

    await pantalla.getByRole('button', { name: 'Ingresos', exact: true }).click()
    await expect.element(pantalla.getByRole('button', { name: 'Otros', exact: true })).toBeVisible()
  })
})

describe('lo de otros miembros de la lista', () => {
  const miGasto = () =>
    mov({ descripcion: 'Leche', totalCent: 100000, compraId: 'a', lugar: 'Coto', fecha: el(5), listaItem: { listaId: 'L1', itemId: 'i1' } })
  const galletitas = item({ id: 'i2', nombre: 'Galletitas', montoCent: 50000 })

  test('se ve en tu compra con quién lo compró, y el pie separa el total de lo tuyo', async () => {
    otros.actual = {
      uid: 'u-yo',
      // i1 es tu propio gasto: no se repite como ajeno.
      items: { L1: [item({ id: 'i1', nombre: 'Leche', compradoPor: 'Juan', montoCent: 100000 }), galletitas] },
      duenos: { L1: 'u-ana' },
      corregidos: [],
    }
    const { pantalla } = await abrir([miGasto()])
    await expect.element(pantalla.getByText('Galletitas')).toBeVisible()
    await expect.element(pantalla.getByText('compró Ana')).toBeVisible()
    await expect.element(pantalla.getByText('Leche')).toBeVisible()
    await expect.element(pantalla.getByText(monto('$ 1.500'))).toBeVisible()
    await expect.element(pantalla.getByText('Solo lo tuyo')).toBeVisible()
    // Sin ser dueño de la lista, solo se mira.
    await expect.element(pantalla.getByRole('button', { name: 'Corregir Galletitas' })).not.toBeInTheDocument()
  })

  test('el dueño de la lista lo toca para corregirlo', async () => {
    otros.actual = { uid: 'u-yo', items: { L1: [galletitas] }, duenos: { L1: 'u-yo' }, corregidos: [] }
    const { pantalla, onCorregir } = await abrir([miGasto()])
    await pantalla.getByRole('button', { name: 'Corregir Galletitas' }).click()
    expect(onCorregir).toHaveBeenCalledWith('L1', galletitas)
  })

  test('lo que compraste y el dueño corrigió se aplica a tu gasto', async () => {
    const corregido = item({
      id: 'i1',
      nombre: 'Leche descremada',
      montoCent: 130000,
      corregidoPor: 'Ana',
      corregidoEn: el(6),
      gasto: {
        descripcion: 'Leche descremada',
        marca: null,
        cantidad: 1,
        precioUnitCent: 130000,
        promo: null,
        totalCent: 130000,
        moneda: 'ARS',
        fecha: el(5),
        lugar: 'Coto',
        comentario: null,
        categoria: null,
        cargadoEn: el(5),
      },
    })
    otros.actual = { uid: 'u-yo', items: { L1: [corregido] }, duenos: { L1: 'u-ana' }, corregidos: [corregido] }
    const { pantalla } = await abrir([miGasto()])
    await expect.poll(async () => (await guardados())[0]).toMatchObject({ descripcion: 'Leche descremada', totalCent: 130000 })
    await expect.element(pantalla.getByText('Leche descremada')).toBeVisible()
  })
})
