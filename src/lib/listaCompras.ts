import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  connectAuthEmulator,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth'
import {
  arrayRemove,
  arrayUnion,
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { useEffect, useMemo, useState } from 'react'
import type { GastoCargado } from '../db/types'
import { firebaseConfig } from './firebase-config'
import {
  camposItem,
  datosCompra,
  datosCorreccion,
  esDeTareas,
  nuevoItem,
  SIN_COMPRA,
  type DatosItem,
  type ItemLista,
  type Lista,
  type Permisos,
  type TipoLista,
} from './listas'

/**
 * Firebase de las listas compartidas: inicio de sesión con Google, suscripciones en vivo y escrituras.
 * Los tipos, los permisos y el armado de lo que se guarda están en lib/listas.ts (sin Firebase, con tests);
 * quién puede escribir qué lo deciden las reglas (firestore.rules, probadas en reglas/).
 */

export const sincronizacionDisponible = firebaseConfig !== null
const EMULADORES = import.meta.env.VITE_EMULADORES === '1'

let _app: FirebaseApp | null = null
let _fs: Firestore | null = null
let _auth: Auth | null = null

function app(): FirebaseApp {
  if (!firebaseConfig) throw new Error('Sincronización sin configurar')
  return (_app ??= initializeApp(firebaseConfig))
}

function fs(): Firestore {
  if (!_fs) {
    // Caché persistente: la lista funciona sin señal y se sincroniza al volver.
    _fs = initializeFirestore(app(), {
      localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
    })
    if (EMULADORES) connectFirestoreEmulator(_fs, '127.0.0.1', 8080)
  }
  return _fs
}

function auth(): Auth {
  if (!_auth) {
    _auth = getAuth(app())
    if (EMULADORES) connectAuthEmulator(_auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  }
  return _auth
}

export function uidActual(): string {
  const u = auth().currentUser
  if (!u) throw new Error('Iniciá sesión para usar las listas')
  return u.uid
}

// ---------- Sesión ----------

export function useUsuario(): { usuario: User | null; cargando: boolean } {
  const [estado, setEstado] = useState<{ usuario: User | null; cargando: boolean }>({ usuario: null, cargando: true })
  useEffect(() => onAuthStateChanged(auth(), (usuario) => setEstado({ usuario, cargando: false })), [])
  return estado
}

/**
 * Cuenta las veces que la app volvió a primer plano después de un rato en el fondo. Android congela
 * la pestaña y la conexión en vivo de Firestore puede quedar muda sin avisar: las suscripciones
 * lo usan para volver a abrirse y traer lo que cambiaron los demás.
 */
export function useAlVolver(): number {
  const [vuelta, setVuelta] = useState(0)
  useEffect(() => {
    let oculta = 0
    const cambio = () => {
      if (document.visibilityState === 'hidden') oculta = Date.now()
      else if (oculta && Date.now() - oculta > 20_000) setVuelta((v) => v + 1)
    }
    document.addEventListener('visibilitychange', cambio)
    return () => document.removeEventListener('visibilitychange', cambio)
  }, [])
  return vuelta
}

export async function iniciarSesion() {
  const proveedor = new GoogleAuthProvider()
  proveedor.setCustomParameters({ prompt: 'select_account' })
  try {
    await signInWithPopup(auth(), proveedor)
  } catch (e) {
    const code = (e as { code?: string }).code
    if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment')
      await signInWithRedirect(auth(), proveedor)
    else if (code !== 'auth/popup-closed-by-user' && code !== 'auth/cancelled-popup-request') throw e
  }
}

export const cerrarSesionGoogle = () => signOut(auth())

// ---------- Listas ----------

const listas = () => collection(fs(), 'listas')
export const refLista = (id: string) => doc(fs(), 'listas', id)
const items = (listaId: string) => collection(fs(), 'listas', listaId, 'items')
/** Colección de las tareas de una lista de tareas (lib/tareas.ts). */
export const coleccionTareas = (listaId: string) => collection(fs(), 'listas', listaId, 'tareas')
export const desdeDoc = <T>(id: string, d: unknown) => ({ id, ...(d as object) }) as T

/** Listas en las que sos miembro (abiertas y cerradas), en vivo. */
export function useMisListas(uid: string | null): { listas: Lista[]; cargando: boolean; error: string | null } {
  const [estado, setEstado] = useState<{ listas: Lista[]; cargando: boolean; error: string | null }>({
    listas: [],
    cargando: true,
    error: null,
  })
  const vuelta = useAlVolver()
  useEffect(() => {
    if (!uid) return
    return onSnapshot(
      query(listas(), where('miembroUids', 'array-contains', uid)),
      (s) =>
        setEstado({
          cargando: false,
          error: null,
          listas: s.docs.map((d) => desdeDoc<Lista>(d.id, d.data())).sort((a, b) => a.creadoEn - b.creadoEn),
        }),
      (e) => setEstado({ listas: [], cargando: false, error: e.message }),
    )
  }, [uid, vuelta])
  return estado
}

/** Una lista puntual (para invitaciones), en vivo. undefined = cargando, null = no existe. */
export function useListaDoc(id: string | null): Lista | null | undefined {
  const [lista, setLista] = useState<Lista | null | undefined>(undefined)
  useEffect(() => {
    if (!id) return
    return onSnapshot(
      refLista(id),
      (s) => setLista(s.exists() ? desdeDoc<Lista>(s.id, s.data()) : null),
      () => setLista(null),
    )
  }, [id])
  return lista
}

export async function crearLista(
  nombre: string,
  quien: string,
  miembros?: Record<string, string>,
  permisos?: Lista['permisos'],
  tipo: TipoLista = 'compras',
): Promise<string> {
  const uid = uidActual()
  const todos = { ...(miembros ?? {}), [uid]: quien }
  const ref = doc(listas())
  await setDoc(ref, {
    nombre: nombre.trim().slice(0, 60),
    duenoUid: uid,
    duenoNombre: quien,
    miembros: todos,
    miembroUids: Object.keys(todos),
    pendientes: {},
    permisos: permisos ?? {},
    cerrada: false,
    cerradaEn: null,
    creadoEn: Date.now(),
    tipo,
    ...(tipo === 'tareas' ? { subsecciones: [] } : {}),
  })
  return ref.id
}

export const pedirUnirse = (id: string, quien: string) =>
  updateDoc(refLista(id), { [`pendientes.${uidActual()}`]: quien.slice(0, 60) })

export const cancelarPedido = (id: string) => updateDoc(refLista(id), { [`pendientes.${uidActual()}`]: deleteField() })

/** Acepta a quien pidió unirse; con `permisos` (ej. SIN_PERMISOS para "Solo ver") entra con esos en vez de los de siempre. */
export const aprobar = (l: Lista, uid: string, permisos?: Permisos) =>
  updateDoc(refLista(l.id), {
    [`miembros.${uid}`]: l.pendientes[uid] ?? 'Invitado',
    miembroUids: arrayUnion(uid),
    [`pendientes.${uid}`]: deleteField(),
    ...(permisos && { [`permisos.${uid}`]: permisos }),
  })

/** El dueño da o quita un permiso a un miembro. */
export const cambiarPermiso = (l: Lista, uid: string, permiso: keyof Permisos, valor: boolean) =>
  updateDoc(refLista(l.id), { [`permisos.${uid}.${permiso}`]: valor })

export const rechazar = (l: Lista, uid: string) => updateDoc(refLista(l.id), { [`pendientes.${uid}`]: deleteField() })

/** Saca a un miembro (dueño) o te saca a vos (salir de la lista). */
export const sacarMiembro = (l: Lista, uid: string) =>
  updateDoc(refLista(l.id), { [`miembros.${uid}`]: deleteField(), miembroUids: arrayRemove(uid) })

/** El Deshacer de sacar a alguien: vuelve con el mismo nombre (los permisos no se habían borrado). */
export const devolverMiembro = (l: Lista, uid: string, nombre: string) =>
  updateDoc(refLista(l.id), { [`miembros.${uid}`]: nombre, miembroUids: arrayUnion(uid) })

export const salirDeLista = (l: Lista) => sacarMiembro(l, uidActual())

export const renombrarLista = (l: Lista, nombre: string) => updateDoc(refLista(l.id), { nombre: nombre.trim().slice(0, 60) })

export const cerrarLista = (l: Lista) => updateDoc(refLista(l.id), { cerrada: true, cerradaEn: Date.now() })

export async function borrarLista(l: Lista) {
  const b = writeBatch(fs())
  for (const d of (await getDocs(esDeTareas(l) ? coleccionTareas(l.id) : items(l.id))).docs) b.delete(d.ref)
  b.delete(refLista(l.id))
  await b.commit()
}

/** Abre una lista nueva con los mismos miembros y los ítems que quedaron pendientes. */
export async function nuevaConPendientes(l: Lista, pendientes: ItemLista[], quien: string): Promise<string> {
  const id = await crearLista(l.nombre, quien, l.miembros, l.permisos)
  const b = writeBatch(fs())
  const ahora = Date.now()
  for (const it of pendientes) {
    const { id: _viejo, ...datos } = it
    void _viejo
    b.set(doc(items(id)), { ...datos, ...SIN_COMPRA, modificadoEn: ahora })
  }
  await b.commit()
  return id
}

/**
 * Al pagar una compra con ítems de la lista: si sos el dueño, la lista se cierra.
 * Devuelve la lista y lo que quedó pendiente (para ofrecer una nueva), o null si no se cerró.
 */
export async function cerrarAlPagar(listaId: string): Promise<{ lista: Lista; pendientes: ItemLista[] } | null> {
  const s = await getDoc(refLista(listaId))
  if (!s.exists()) return null
  const l = desdeDoc<Lista>(s.id, s.data())
  if (l.cerrada || l.duenoUid !== auth().currentUser?.uid) return null
  await cerrarLista(l)
  const pend = await getDocs(query(items(listaId), where('comprado', '==', false)))
  return { lista: l, pendientes: pend.docs.map((d) => desdeDoc<ItemLista>(d.id, d.data())) }
}

export const linkLista = (listaId: string, tipo: TipoLista = 'compras') =>
  `${location.origin}${import.meta.env.BASE_URL}?${tipo === 'tareas' ? 'tareas' : 'lista'}=${listaId}`

// ---------- Ítems ----------

/** Agrega un ítem arriba de todo y devuelve su id (la escritura sigue en segundo plano). */
export function agregarItem(
  listaId: string,
  datos: DatosItem,
  quien: string,
): { id: string; item: ItemLista; guardado: Promise<void> } {
  const item = nuevoItem(datos, uidActual(), quien, Date.now())
  // Sin await: con caché local se ve al instante y se sube cuando hay señal.
  const ref = doc(items(listaId))
  return { id: ref.id, item: { ...item, id: ref.id }, guardado: setDoc(ref, item) }
}

/** Marca comprado (o actualiza lo comprado al editar el gasto). gasto null = "ya comprado, sin gasto". */
export const comprarItem = (listaId: string, itemId: string, quien: string, gasto: GastoCargado | null) =>
  updateDoc(doc(items(listaId), itemId), datosCompra(uidActual(), quien, gasto, Date.now()))

/**
 * El dueño de la lista corrige lo que compró otro miembro. Se guarda lo que había cargado esa persona
 * (solo la primera vez: los cambios siguientes se comparan contra eso) y su teléfono aplica la corrección a su gasto.
 */
export const corregirComprado = (listaId: string, it: ItemLista, gasto: GastoCargado, quien: string, original: GastoCargado) =>
  updateDoc(doc(items(listaId), it.id), datosCorreccion(it, gasto, quien, original, Date.now()))

export const volverAPendiente = (listaId: string, itemId: string) =>
  updateDoc(doc(items(listaId), itemId), { ...SIN_COMPRA, modificadoEn: Date.now() })

/** Cambia la posición de un ítem (arrastrándolo en la lista). */
export const moverItem = (listaId: string, itemId: string, orden: number) =>
  updateDoc(doc(items(listaId), itemId), { orden, modificadoEn: Date.now() })

export const cambiarGrupo = (listaId: string, itemId: string, grupo: string | null) =>
  updateDoc(doc(items(listaId), itemId), { grupo, modificadoEn: Date.now() })

/** Corrige un ítem (lápiz): nombre, cantidad, marca y grupo. */
export const editarItem = (listaId: string, itemId: string, datos: DatosItem) =>
  updateDoc(doc(items(listaId), itemId), { ...camposItem(datos), modificadoEn: Date.now() })

/** Vuelve a crear un ítem quitado, igual que estaba (Deshacer). */
export function restaurarItem(listaId: string, item: ItemLista) {
  const { id, ...datos } = item
  return setDoc(doc(items(listaId), id), datos)
}

export const borrarItem = (listaId: string, itemId: string) => deleteDoc(doc(items(listaId), itemId))

export interface EstadoItems {
  items: ItemLista[]
  cargando: boolean
  error: string | null
  /** true si hay cambios propios que todavía no llegaron al servidor. */
  pendiente: boolean
}

export function useItems(listaId: string | null): EstadoItems {
  const [estado, setEstado] = useState<EstadoItems>({ items: [], cargando: true, error: null, pendiente: false })
  // Reintento: una lista recién creada (o recién aprobada) puede no estar aún en el servidor
  // cuando se abre, y Firestore corta la suscripción ante el primer rechazo.
  const [intento, setIntento] = useState(0)
  const vuelta = useAlVolver()
  useEffect(() => {
    if (!listaId) return
    let timer: number | undefined
    const off = onSnapshot(
      items(listaId),
      { includeMetadataChanges: true },
      (s) =>
        setEstado({
          cargando: false,
          error: null,
          pendiente: s.metadata.hasPendingWrites,
          items: s.docs.map((d) => desdeDoc<ItemLista>(d.id, d.data())),
        }),
      (e) => {
        if (intento < 5) timer = window.setTimeout(() => setIntento((i) => i + 1), 1000 * (intento + 1))
        else setEstado({ items: [], cargando: false, error: e.message, pendiente: false })
      },
    )
    return () => {
      off()
      clearTimeout(timer)
    }
  }, [listaId, intento, vuelta])
  return estado
}

/**
 * Lo que compraron otros miembros en estas listas, para mostrarlo junto a tus compras en Movimientos.
 * Vacío si no iniciaste sesión o no sos miembro. uid: tu usuario, para no repetir lo tuyo.
 */
export function useCompradosDeOtros(listaIds: string[]): {
  uid: string | null
  items: Record<string, ItemLista[]>
  /** Dueño de cada lista: el dueño puede corregir lo que compraron los demás. */
  duenos: Record<string, string>
  /** Lo que compraste vos y el dueño corrigió: tu teléfono lo aplica a tu gasto. */
  corregidos: ItemLista[]
} {
  const { usuario } = useUsuario()
  const uid = usuario?.uid ?? null
  const [porLista, setPorLista] = useState<Record<string, ItemLista[]>>({})
  const [corregidosPorLista, setCorregidos] = useState<Record<string, ItemLista[]>>({})
  const [duenos, setDuenos] = useState<Record<string, string>>({})
  const clave = listaIds.join(',')
  useEffect(() => {
    if (!uid || !clave) return
    const ids = clave.split(',')
    // El dueño no cambia: alcanza con leerlo una vez por lista.
    for (const id of ids)
      getDoc(refLista(id))
        .then((d) => d.exists() && setDuenos((prev) => (prev[id] === d.data().duenoUid ? prev : { ...prev, [id]: d.data().duenoUid })))
        .catch(() => {})
    const offs = ids.map((id) =>
      onSnapshot(
        query(items(id), where('comprado', '==', true)),
        (s) => {
          const todos = s.docs.map((d) => desdeDoc<ItemLista>(d.id, d.data()))
          setPorLista((prev) => ({ ...prev, [id]: todos.filter((it) => it.compradoPorUid !== uid) }))
          const mios = todos.filter((it) => it.compradoPorUid === uid && it.corregidoEn)
          setCorregidos((prev) => (!mios.length && !prev[id]?.length ? prev : { ...prev, [id]: mios }))
        },
        () => setPorLista((prev) => ({ ...prev, [id]: [] })),
      ),
    )
    return () => offs.forEach((off) => off())
  }, [uid, clave])
  // El mismo objeto mientras no cambie nada: si fuera uno nuevo en cada render, quien lo pasa hacia arriba
  // en un efecto (CompradosDeOtros → Movimientos) dispararía otro render, y así sin fin.
  return useMemo(
    () => ({ uid, items: porLista, duenos, corregidos: Object.values(corregidosPorLista).flat() }),
    [uid, porLista, duenos, corregidosPorLista],
  )
}
