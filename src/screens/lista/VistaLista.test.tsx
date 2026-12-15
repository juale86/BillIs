import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { render } from 'vitest-browser-react'
import { db } from '../../db/db'
import type { Movimiento } from '../../db/types'
import { registrarAvisos, type Aviso } from '../../lib/avisos'
import { nuevoItem, olvidarRecientes, SIN_FILTROS_LISTA, type ItemLista, type Lista, type OrdenLista } from '../../lib/listas'
import { baseNueva, guardados, mov } from '../../test/fabricas'
import { ConDatos } from '../../test/ConDatos'
import { VistaLista } from './VistaLista'

// Firebase se reemplaza por una lista en memoria: las escrituras cambian los ítems y useItems los redibuja.
const tienda = vi.hoisted(() => ({ items: [] as ItemLista[], oyentes: new Set<() => void>(), n: 0 }))
vi.mock('../../lib/firebase-config', () => ({ firebaseConfig: { apiKey: 'test' } }))
vi.mock('../../lib/listaCompras', async () => {
  const { useSyncExternalStore } = await import('react')
  const { nuevoItem, camposItem, SIN_COMPRA } = await import('../../lib/listas')
  const poner = (items: ItemLista[]) => {
    tienda.items = items
    tienda.oyentes.forEach((f) => f())
  }
  const cambiar = (id: string, c: Partial<ItemLista>) => {
    poner(tienda.items.map((it) => (it.id === id ? { ...it, ...c, modificadoEn: Date.now() } : it)))
    return Promise.resolve()
  }
  const suscribir = (f: () => void) => {
    tienda.oyentes.add(f)
    return () => tienda.oyentes.delete(f)
  }
  return {
    useItems: () => ({ items: useSyncExternalStore(suscribir, () => tienda.items), cargando: false, error: null, pendiente: false }),
    agregarItem: (_l: string, d: Parameters<typeof nuevoItem>[0], quien: string) => {
      const item = { ...nuevoItem(d, 'u-yo', quien, Date.now()), id: `n${++tienda.n}` }
      poner([...tienda.items, item])
      return { id: item.id, item, guardado: Promise.resolve() }
    },
    editarItem: (_l: string, id: string, d: Parameters<typeof camposItem>[0]) => cambiar(id, camposItem(d)),
    cambiarGrupo: (_l: string, id: string, grupo: string | null) => cambiar(id, { grupo }),
    moverItem: (_l: string, id: string, orden: number) => cambiar(id, { orden }),
    volverAPendiente: (_l: string, id: string) => cambiar(id, SIN_COMPRA),
    borrarItem: (_l: string, id: string) => {
      poner(tienda.items.filter((it) => it.id !== id))
      return Promise.resolve()
    },
    restaurarItem: (_l: string, it: ItemLista) => {
      poner([...tienda.items, it])
      return Promise.resolve()
    },
    cerrarLista: vi.fn(() => Promise.resolve()),
    nuevaConPendientes: vi.fn(() => Promise.resolve('L2')),
  }
})

let aviso: Aviso | null = null
beforeEach(async () => {
  tienda.items = []
  aviso = null
  registrarAvisos((a) => (aviso = a))
  olvidarRecientes('L1')
  await baseNueva()
})
afterEach(() => registrarAvisos(null))

const lista = (c: Partial<Lista> = {}): Lista => ({
  id: 'L1',
  nombre: 'Súper',
  duenoUid: 'u-yo',
  duenoNombre: 'Juan',
  miembros: { 'u-yo': 'Juan', 'u-ana': 'Ana' },
  miembroUids: ['u-yo', 'u-ana'],
  pendientes: {},
  cerrada: false,
  cerradaEn: null,
  creadoEn: 0,
  ...c,
})

let nItem = 0
const item = (nombre: string, c: Partial<ItemLista> = {}): ItemLista => ({
  ...nuevoItem({ nombre, cantidad: '', marca: '', grupo: null }, 'u-yo', 'Juan', Date.now()),
  id: `i${++nItem}`,
  ...c,
})

/** Comprado hoy por quien se diga, con su monto. */
const comprado = (nombre: string, montoCent: number, uid = 'u-yo', quien = 'Juan', c: Partial<ItemLista> = {}) =>
  item(nombre, { comprado: true, compradoPorUid: uid, compradoPor: quien, montoCent, moneda: 'ARS', ...c })

async function abrir(items: ItemLista[], { l = lista(), uid = 'u-yo', orden = 'grupos' as OrdenLista, movs = [] as Movimiento[] } = {}) {
  tienda.items = items
  await db.movimientos.bulkAdd(movs)
  const onComprar = vi.fn()
  const onBorrarGasto = vi.fn()
  function Pantalla() {
    const [filtros, setFiltros] = useState(SIN_FILTROS_LISTA)
    return (
      <ConDatos>
        {(datos) => (
          <VistaLista
            datos={datos}
            lista={l}
            uid={uid}
            yo="Juan"
            orden={orden}
            filtros={filtros}
            setFiltros={setFiltros}
            invitacion={null}
            setInvitacion={() => {}}
            onComprar={onComprar}
            onVerGasto={() => {}}
            onBorrarGasto={onBorrarGasto}
            onCorregir={() => {}}
          />
        )}
      </ConDatos>
    )
  }
  const pantalla = await render(<Pantalla />)
  return { pantalla, onComprar, onBorrarGasto }
}

const enTienda = (nombre: string) => tienda.items.find((it) => it.nombre === nombre)

describe('pendientes', () => {
  test('por grupos: cada pendiente bajo su grupo, lo comprado abajo y plegado con quién lo compró, y el total', async () => {
    const { pantalla } = await abrir([
      item('Leche', { grupo: 'frescos' }),
      item('Lavandina', { grupo: 'limpieza' }),
      item('Pilas'),
      comprado('Yerba', 250000, 'u-ana', 'Ana'),
    ])
    const titulos = pantalla.getByText(/^(Frescos \(|Limpieza y|Sin grupo|Comprados)/)
    await expect.element(titulos.first()).toBeVisible()
    expect(titulos.elements().map((e) => e.textContent)).toEqual([
      'Frescos (Lácteos, Fiambrería y Masas)',
      'Limpieza y Perfumería',
      'Sin grupo',
      'Comprados (1)',
    ])
    // Lo comprado arranca plegado; se abre tocando el título.
    await expect.element(pantalla.getByText('compró Ana')).not.toBeInTheDocument()
    await pantalla.getByRole('button', { name: 'Comprados (1)' }).click()
    await expect.element(pantalla.getByText('compró Ana')).toBeVisible()
    await expect.element(pantalla.getByText(/^\$\s2\.500,00$/).last()).toBeVisible()
  })

  test('agregar propone el grupo por el nombre y lo deja arriba de todo, sin título', async () => {
    const { pantalla } = await abrir([item('Pilas')])
    await pantalla.getByRole('textbox', { name: 'Agregar a la lista' }).fill('Leche')
    await expect.element(pantalla.getByRole('combobox', { name: 'Grupo' })).toHaveValue('frescos')
    await pantalla.getByRole('button', { name: 'Agregar', exact: true }).click()

    const primero = () => pantalla.getByRole('listitem').filter({ hasText: /Leche|Pilas/ }).first().element().textContent
    await expect.poll(primero).toMatch(/^Leche/)
    expect(pantalla.getByText('Recién agregados').query()).toBeNull()
    expect(enTienda('Leche')).toMatchObject({ grupo: 'frescos', agregadoPor: 'Juan' })
    await expect.element(pantalla.getByRole('textbox', { name: 'Agregar a la lista' })).toHaveValue('')
  })

  test('"Agregar y comprar" agrega y abre el gasto; el círculo de un pendiente también lo compra', async () => {
    const { pantalla, onComprar } = await abrir([item('Pilas')])
    await pantalla.getByRole('textbox', { name: 'Agregar a la lista' }).fill('Pan')
    await pantalla.getByRole('button', { name: 'Agregar y comprar' }).click()
    expect(onComprar).toHaveBeenCalledWith('L1', expect.objectContaining({ nombre: 'Pan' }))
    await pantalla.getByRole('checkbox', { name: 'Comprar Pilas' }).click()
    expect(onComprar).toHaveBeenLastCalledWith('L1', expect.objectContaining({ nombre: 'Pilas' }))
  })

  test('tocar un pendiente lo corrige (nombre, cantidad y marca) en el formulario de arriba', async () => {
    const { pantalla } = await abrir([item('Lech')])
    await pantalla.getByRole('button', { name: 'Corregir Lech' }).click()
    const campo = pantalla.getByRole('textbox', { name: 'Producto (corrigiendo Lech)' })
    await expect.element(campo).toHaveValue('Lech')
    await campo.fill('Leche')
    await pantalla.getByRole('textbox', { name: 'Cantidad' }).fill('2')
    await pantalla.getByRole('textbox', { name: 'Marca' }).fill('La Serenísima')
    await pantalla.getByRole('button', { name: 'Guardar' }).click()

    expect(enTienda('Leche')).toMatchObject({ cantidad: '2', marca: 'La Serenísima' })
    await expect.element(pantalla.getByRole('button', { name: 'Guardar' })).not.toBeInTheDocument()
  })

  test('quitar con ✕ avisa y Deshacer lo devuelve', async () => {
    const { pantalla } = await abrir([item('Pilas')])
    await pantalla.getByRole('button', { name: 'Quitar Pilas' }).click()
    await expect.element(pantalla.getByText('Pilas')).not.toBeInTheDocument()
    expect(aviso?.texto).toBe('Quitaste Pilas')

    aviso!.deshacer!()
    await expect.element(pantalla.getByText('Pilas')).toBeVisible()
  })

  test('elegir el grupo desde el chip lo cambia', async () => {
    const { pantalla } = await abrir([item('Pilas')])
    await pantalla.getByRole('button', { name: 'Elegir grupo de Pilas' }).click()
    await pantalla.getByRole('dialog', { name: 'Grupo de Pilas' }).getByRole('button', { name: 'Herramientas' }).click()
    await expect.element(pantalla.getByRole('button', { name: 'Grupo Herramientas, cambiar' })).toBeVisible()
    expect(enTienda('Pilas')?.grupo).toBe('herramientas')
  })

  test('buscar por quien agregó deja solo lo suyo, también lo comprado y desplegado', async () => {
    const ana = { agregadoPorUid: 'u-ana', agregadoPor: 'Ana' }
    const { pantalla } = await abrir([item('Pilas'), item('Galletitas', ana), comprado('Yerba', 1000), comprado('Mate', 1000, 'u-yo', 'Juan', ana)])
    await pantalla.getByRole('searchbox', { name: 'Buscar y filtrar' }).click()
    await pantalla.getByRole('button', { name: 'Agregado por Ana' }).click()
    await expect.element(pantalla.getByText('Galletitas')).toBeVisible()
    await expect.element(pantalla.getByText('Mate')).toBeVisible()
    await expect.element(pantalla.getByText('Pilas')).not.toBeInTheDocument()
    await expect.element(pantalla.getByText('Yerba')).not.toBeInTheDocument()
  })
})

describe('comprados', () => {
  test('volver a pendientes ofrece borrar el gasto; si no, el gasto queda sin el ítem', async () => {
    const it = comprado('Yerba', 250000)
    const gasto = mov({ descripcion: 'Yerba', totalCent: 250000, listaItem: { listaId: 'L1', itemId: it.id } })
    const { pantalla, onBorrarGasto } = await abrir([it], { movs: [gasto] })
    await pantalla.getByRole('button', { name: 'Comprados (1)' }).click()
    await pantalla.getByRole('button', { name: 'Volver Yerba a pendientes' }).click()
    await expect.element(pantalla.getByRole('alertdialog', { name: /¿Borrar también el gasto de \$\s2\.500,00\?/ })).toBeVisible()
    await pantalla.getByRole('button', { name: 'Cancelar' }).click()

    await expect.poll(() => enTienda('Yerba')?.comprado).toBe(false)
    expect(onBorrarGasto).not.toHaveBeenCalled()
    expect((await guardados())[0].listaItem).toBeUndefined()
  })
})

describe('permisos', () => {
  test('un miembro con los permisos de siempre agrega pero no compra ni corrige lo ajeno', async () => {
    const { pantalla } = await abrir([item('Pilas')], { uid: 'u-ana' })
    await expect.element(pantalla.getByRole('textbox', { name: 'Agregar a la lista' })).toBeVisible()
    await expect.element(pantalla.getByRole('checkbox', { name: 'Pilas (no tenés permiso para comprar)' })).toBeDisabled()
    await expect.element(pantalla.getByRole('button', { name: 'Corregir Pilas' })).not.toBeInTheDocument()
    await expect.element(pantalla.getByRole('button', { name: 'Cerrar lista' })).not.toBeInTheDocument()
  })

  test('cerrada, nadie agrega y el dueño ve el aviso con los pendientes', async () => {
    const { pantalla } = await abrir([item('Pilas')], { l: lista({ cerrada: true, cerradaEn: Date.now() }) })
    await expect.element(pantalla.getByText(/Solo vos podés corregir sus ítems/)).toBeVisible()
    await expect.element(pantalla.getByRole('button', { name: 'Nueva lista con 1 pendientes' })).toBeVisible()
    await expect.element(pantalla.getByRole('textbox', { name: 'Agregar a la lista' })).not.toBeInTheDocument()
    await expect.element(pantalla.getByRole('button', { name: 'Quitar Pilas' })).not.toBeInTheDocument()
  })
})
