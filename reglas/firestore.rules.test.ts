// Reglas de Firestore (firestore.rules) contra el emulador: quién puede leer y escribir cada cosa.
// Correr con `npm run test:reglas` (levanta el emulador, necesita Java 21).
import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { arrayRemove, arrayUnion, deleteDoc, deleteField, doc, getDoc, getDocs, collection, setDoc, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, test } from 'vitest'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-billis',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(() => env.cleanup())
beforeEach(() => env.clearFirestore())

// Ana es la dueña, Beto es miembro y Caro no tiene nada que ver con la lista.
const db = (uid: string) => env.authenticatedContext(uid).firestore()
const anonimo = () => env.unauthenticatedContext().firestore()
const lista = (uid: string, id = 'L1') => doc(db(uid), 'listas', id)
const item = (uid: string, itemId = 'i1', listaId = 'L1') => doc(db(uid), 'listas', listaId, 'items', itemId)
const tarea = (uid: string, tareaId = 't1') => doc(db(uid), 'listas', 'T1', 'tareas', tareaId)

function datosLista(extra: Record<string, unknown> = {}) {
  return {
    nombre: 'Súper',
    duenoUid: 'ana',
    duenoNombre: 'Ana',
    miembros: { ana: 'Ana', beto: 'Beto' },
    miembroUids: ['ana', 'beto'],
    pendientes: {},
    permisos: {},
    cerrada: false,
    cerradaEn: null,
    creadoEn: 1,
    tipo: 'compras',
    ...extra,
  }
}

function datosItem(extra: Record<string, unknown> = {}) {
  return {
    nombre: 'Leche',
    cantidad: null,
    marca: null,
    comprado: false,
    agregadoPorUid: 'ana',
    agregadoPor: 'Ana',
    compradoPorUid: null,
    compradoPor: null,
    montoCent: null,
    moneda: null,
    creadoEn: 1,
    modificadoEn: 1,
    orden: -1,
    grupo: null,
    ...extra,
  }
}

function datosTarea(extra: Record<string, unknown> = {}) {
  return {
    texto: 'Pagar la luz',
    hecha: false,
    hechaPorUid: null,
    hechaPor: null,
    hechaEn: null,
    agregadoPorUid: 'ana',
    agregadoPor: 'Ana',
    responsableUid: null,
    responsable: null,
    vence: null,
    nota: null,
    subseccion: null,
    creadoEn: 1,
    modificadoEn: 1,
    ...extra,
  }
}

/** Arma el estado inicial sin pasar por las reglas. */
async function preparar(listaExtra: Record<string, unknown> = {}, items: Record<string, Record<string, unknown>> = {}) {
  await env.withSecurityRulesDisabled(async (ctx) => {
    const f = ctx.firestore()
    await setDoc(doc(f, 'listas', 'L1'), datosLista(listaExtra))
    for (const [id, extra] of Object.entries(items)) await setDoc(doc(f, 'listas', 'L1', 'items', id), datosItem(extra))
  })
}

const comprar = (quien: string, nombre: string) => ({
  comprado: true,
  compradoPorUid: quien,
  compradoPor: nombre,
  montoCent: 150000,
  moneda: 'ARS',
  gasto: null,
  modificadoEn: 2,
})

describe('quién ve una lista', () => {
  test('sin iniciar sesión no se ve nada', async () => {
    await preparar({}, { i1: {} })
    await assertFails(getDoc(doc(anonimo(), 'listas', 'L1')))
    await assertFails(getDoc(doc(anonimo(), 'listas', 'L1', 'items', 'i1')))
  })

  test('alguien ajeno con el link ve el nombre de la lista pero no sus ítems', async () => {
    await preparar({}, { i1: {} })
    await assertSucceeds(getDoc(lista('caro')))
    await assertFails(getDoc(item('caro')))
    await assertFails(getDocs(collection(db('caro'), 'listas', 'L1', 'items')))
  })

  test('un miembro ve los ítems', async () => {
    await preparar({}, { i1: {} })
    await assertSucceeds(getDocs(collection(db('beto'), 'listas', 'L1', 'items')))
  })
})

describe('unirse y salir', () => {
  test('alguien ajeno pide unirse, pero no se puede agregar como miembro ni anotar a otro', async () => {
    await preparar()
    await assertSucceeds(updateDoc(lista('caro'), { 'pendientes.caro': 'Caro' }))
    await assertFails(updateDoc(lista('caro'), { 'pendientes.dani': 'Dani' }))
    await assertFails(updateDoc(lista('caro'), { 'miembros.caro': 'Caro', miembroUids: arrayUnion('caro') }))
  })

  test('solo la dueña aprueba un pedido', async () => {
    await preparar({ pendientes: { caro: 'Caro' } })
    const aprobar = { 'miembros.caro': 'Caro', miembroUids: arrayUnion('caro'), 'pendientes.caro': deleteField() }
    await assertFails(updateDoc(lista('beto'), aprobar))
    await assertSucceeds(updateDoc(lista('ana'), aprobar))
  })

  test('un miembro puede salir, pero no sacar a otro', async () => {
    await preparar({ miembros: { ana: 'Ana', beto: 'Beto', caro: 'Caro' }, miembroUids: ['ana', 'beto', 'caro'] })
    await assertFails(updateDoc(lista('beto'), { 'miembros.caro': deleteField(), miembroUids: arrayRemove('caro') }))
    await assertSucceeds(updateDoc(lista('beto'), { 'miembros.beto': deleteField(), miembroUids: arrayRemove('beto') }))
  })
})

describe('permisos', () => {
  test('un miembro no se puede dar permisos: solo la dueña', async () => {
    await preparar()
    await assertFails(updateDoc(lista('beto'), { 'permisos.beto.comprar': true }))
    await assertSucceeds(updateDoc(lista('ana'), { 'permisos.beto.comprar': true }))
  })

  test('nadie crea una lista a nombre de otra persona', async () => {
    await assertFails(setDoc(lista('caro', 'L2'), datosLista({ miembros: { caro: 'Caro' }, miembroUids: ['caro'] })))
    await assertSucceeds(
      setDoc(lista('caro', 'L2'), datosLista({ duenoUid: 'caro', duenoNombre: 'Caro', miembros: { caro: 'Caro' }, miembroUids: ['caro'] })),
    )
  })

  test('por defecto un miembro agrega ítems a su nombre, pero no a nombre de otro', async () => {
    await preparar()
    await assertSucceeds(setDoc(item('beto', 'i2'), datosItem({ agregadoPorUid: 'beto', agregadoPor: 'Beto' })))
    await assertFails(setDoc(item('beto', 'i3'), datosItem({ agregadoPorUid: 'ana' })))
    await assertFails(setDoc(item('caro', 'i4'), datosItem({ agregadoPorUid: 'caro', agregadoPor: 'Caro' })))
  })

  test('por defecto un miembro corrige y quita lo suyo, pero no lo de otro', async () => {
    await preparar({}, { deAna: {}, deBeto: { agregadoPorUid: 'beto', agregadoPor: 'Beto' } })
    await assertSucceeds(updateDoc(item('beto', 'deBeto'), { nombre: 'Leche descremada', modificadoEn: 2 }))
    await assertFails(updateDoc(item('beto', 'deAna'), { nombre: 'Otra cosa', modificadoEn: 2 }))
    await assertFails(deleteDoc(item('beto', 'deAna')))
    await assertSucceeds(deleteDoc(item('beto', 'deBeto')))
  })

  test('marcar comprado pide el permiso "comprar"', async () => {
    await preparar({}, { i1: {} })
    await assertFails(updateDoc(item('beto'), comprar('beto', 'Beto')))
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'listas', 'L1'), { 'permisos.beto.comprar': true }))
    await assertSucceeds(updateDoc(item('beto'), comprar('beto', 'Beto')))
  })

  test('se compra en cualquier moneda con código de tres letras (EUR), no con cualquier texto', async () => {
    await preparar({}, { i1: {} })
    await assertFails(updateDoc(item('ana'), { ...comprar('ana', 'Ana'), moneda: 'euros' }))
    await assertSucceeds(updateDoc(item('ana'), { ...comprar('ana', 'Ana'), moneda: 'EUR' }))
  })

  test('con "editar" un miembro corrige cualquier ítem', async () => {
    await preparar({ permisos: { beto: { editar: true } } }, { i1: {} })
    await assertSucceeds(updateDoc(item('beto'), { nombre: 'Leche entera', modificadoEn: 2 }))
  })

  test('un ítem no puede cambiar de autor', async () => {
    await preparar({ permisos: { beto: { editar: true } } }, { i1: {} })
    await assertFails(updateDoc(item('beto'), { agregadoPorUid: 'beto', modificadoEn: 2 }))
  })
})

describe('lista cerrada', () => {
  test('nadie agrega ítems y solo la dueña corrige los que hay', async () => {
    await preparar({ cerrada: true, cerradaEn: 2 }, { i1: {} })
    await assertFails(setDoc(item('beto', 'i2'), datosItem({ agregadoPorUid: 'beto', agregadoPor: 'Beto' })))
    await assertFails(setDoc(item('ana', 'i2'), datosItem()))
    await assertSucceeds(updateDoc(item('ana'), { nombre: 'Leche entera', modificadoEn: 2 }))
  })

  test('no se puede reabrir', async () => {
    await preparar({ cerrada: true, cerradaEn: 2 })
    await assertFails(updateDoc(lista('ana'), { cerrada: false }))
  })

  test('solo la dueña la borra', async () => {
    await preparar()
    await assertFails(deleteDoc(lista('beto')))
    await assertSucceeds(deleteDoc(lista('ana')))
  })
})

describe('corrección de la dueña sobre lo que compró otro', () => {
  const gasto = { descripcion: 'Leche', cantidad: 1, totalCent: 150000, moneda: 'ARS' }
  const corregido = { descripcion: 'Leche', cantidad: 1, totalCent: 120000, moneda: 'ARS' }
  const compradoPorBeto = { comprado: true, compradoPorUid: 'beto', compradoPor: 'Beto', montoCent: 150000, moneda: 'ARS', gasto }

  test('la dueña corrige el monto guardando lo que había cargado quien lo compró, aun con la lista cerrada', async () => {
    await preparar({ cerrada: true, cerradaEn: 2 }, { i1: compradoPorBeto })
    await assertSucceeds(
      updateDoc(item('ana'), { montoCent: 120000, gasto: corregido, original: gasto, corregidoPor: 'Ana', corregidoEn: 3, modificadoEn: 3 }),
    )
  })

  test('sin guardar lo original no se puede corregir', async () => {
    await preparar({ cerrada: true, cerradaEn: 2 }, { i1: compradoPorBeto })
    await assertFails(updateDoc(item('ana'), { montoCent: 120000, gasto: corregido, modificadoEn: 3 }))
  })

  test('un miembro que puede comprar no inventa una corrección de la dueña', async () => {
    await preparar({ permisos: { beto: { comprar: true } } }, { i1: compradoPorBeto })
    await assertFails(updateDoc(item('beto'), { original: gasto, corregidoPor: 'Ana', corregidoEn: 3, modificadoEn: 3 }))
    await assertSucceeds(updateDoc(item('beto'), { montoCent: 140000, modificadoEn: 3 }))
  })
})

describe('tareas', () => {
  async function prepararTareas(tareas: Record<string, Record<string, unknown>> = {}) {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const f = ctx.firestore()
      await setDoc(doc(f, 'listas', 'T1'), datosLista({ nombre: 'Casa', tipo: 'tareas', subsecciones: [] }))
      for (const [id, extra] of Object.entries(tareas)) await setDoc(doc(f, 'listas', 'T1', 'tareas', id), datosTarea(extra))
    })
  }

  test('por defecto un miembro tilda tareas, pero queda a su nombre y no al de otro', async () => {
    await prepararTareas({ t1: {} })
    const tildar = (uid: string) => ({ hecha: true, hechaPorUid: uid, hechaPor: 'X', hechaEn: 2, modificadoEn: 2 })
    await assertFails(updateDoc(tarea('beto'), tildar('ana')))
    await assertSucceeds(updateDoc(tarea('beto'), tildar('beto')))
  })

  test('la conclusión la corrige quien hizo la tarea', async () => {
    await prepararTareas({ t1: { hecha: true, hechaPorUid: 'ana', hechaPor: 'Ana', hechaEn: 2, conclusion: 'Pagada' } })
    await assertFails(updateDoc(tarea('beto'), { conclusion: 'No se pagó', modificadoEn: 3 }))
    await assertSucceeds(updateDoc(tarea('ana'), { conclusion: 'Pagada con débito', modificadoEn: 3 }))
  })

  test('en una lista de compras no se pueden crear tareas', async () => {
    await preparar()
    await assertFails(setDoc(doc(db('ana'), 'listas', 'L1', 'tareas', 't1'), datosTarea()))
  })
})
