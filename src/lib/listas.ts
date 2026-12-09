import type { OrdenLista } from './orden'
import { normalizar } from '../db/db'
import type { GastoCargado, Moneda } from '../db/types'

/**
 * Listas de compras compartidas (Firestore + inicio de sesión con Google).
 *
 * listas/{listaId}
 *   nombre, duenoUid, duenoNombre, creadoEn, cerrada, cerradaEn
 *   tipo: 'compras' (o ausente, las viejas) | 'tareas'; subsecciones (solo tareas, lib/tareas.ts)
 *   miembros: { uid: nombre }, miembroUids: [uid]   ← quién ve y edita
 *   permisos: { uid: { agregar, comprar, editar } } ← lo que puede cada miembro (lo da el dueño)
 *   pendientes: { uid: nombre }                     ← pidieron unirse, falta aprobar
 * listas/{listaId}/items/{itemId}
 *   nombre, cantidad, marca, comprado, agregadoPorUid, agregadoPor,
 *   compradoPorUid, compradoPor, montoCent, moneda, creadoEn, modificadoEn, orden, grupo,
 *   gasto (lo cargado al comprar), original, corregidoPor, corregidoEn (corrección del dueño)
 * listas/{listaId}/tareas/{tareaId}  ← lib/tareas.ts
 *
 * Permisos (firestore.rules): el dueño puede todo y da permisos; cada miembro, según los suyos
 * (por defecto solo agregar). Cerrada, solo el dueño corrige los ítems.
 */

export interface Lista {
  id: string
  nombre: string
  duenoUid: string
  duenoNombre: string
  miembros: Record<string, string>
  miembroUids: string[]
  pendientes: Record<string, string>
  /** Permisos de cada miembro; lo que falta vale PERMISOS_ESTANDAR. */
  permisos?: Record<string, Partial<Permisos>>
  cerrada: boolean
  cerradaEn: number | null
  creadoEn: number
  /** Ausente en las listas viejas: son de compras. */
  tipo?: TipoLista
  /** Solo en las de tareas: subsecciones en orden. */
  subsecciones?: Subseccion[]
}

export type TipoLista = 'compras' | 'tareas'
export interface Subseccion {
  id: string
  nombre: string
}
export const esDeTareas = (l: Lista) => l.tipo === 'tareas'

export interface Permisos {
  /** Agregar ítems y corregir o quitar los propios. */
  agregar: boolean
  /** Marcar comprado (con o sin gasto) y volver a pendiente. */
  comprar: boolean
  /** Corregir, mover y quitar cualquier ítem. */
  editar: boolean
}

/** Lo que puede un miembro recién aceptado: agregar, pero no comprar. En las de tareas, también tildar. */
const PERMISOS_ESTANDAR: Permisos = { agregar: true, comprar: false, editar: false }
const PERMISOS_ESTANDAR_TAREAS: Permisos = { agregar: true, comprar: true, editar: false }
/** "Solo ver": el dueño acepta a alguien que solo mira la lista (después le puede dar permisos). */
export const SIN_PERMISOS: Permisos = { agregar: false, comprar: false, editar: false }

const ETIQUETAS_COMPRAS: Record<keyof Permisos, string> = { agregar: 'Agregar', comprar: 'Comprar', editar: 'Editar' }
const ETIQUETAS_TAREAS: Record<keyof Permisos, string> = { agregar: 'Agregar', comprar: 'Tildar', editar: 'Editar' }
/** Cómo se llama cada permiso en esta lista ("Comprar" en las de compras, "Tildar" en las de tareas). */
export const etiquetasPermiso = (l: Lista) => (esDeTareas(l) ? ETIQUETAS_TAREAS : ETIQUETAS_COMPRAS)

/** Permisos de alguien en la lista (el dueño los tiene todos). */
export function permisosDe(l: Lista, uid: string): Permisos {
  if (l.duenoUid === uid) return { agregar: true, comprar: true, editar: true }
  return { ...(esDeTareas(l) ? PERMISOS_ESTANDAR_TAREAS : PERMISOS_ESTANDAR), ...(l.permisos?.[uid] ?? {}) }
}

export interface ItemLista {
  id: string
  nombre: string
  cantidad: string | null
  marca: string | null
  comprado: boolean
  agregadoPorUid: string
  agregadoPor: string
  compradoPorUid: string | null
  compradoPor: string | null
  /** Lo que se pagó (total del gasto), visible para todos. null = comprado sin gasto. */
  montoCent: number | null
  moneda: Moneda | null
  creadoEn: number
  modificadoEn: number
  /** Posición entre los pendientes (se ordena de menor a mayor). Los ítems viejos no lo tienen: usan creadoEn. */
  orden?: number
  /** Grupo de compra (lib/grupos.ts). null o ausente = sin grupo. */
  grupo?: string | null
  /** Lo que tiene cargado el gasto con que se compró (desde 1.20). El dueño lo puede corregir. */
  gasto?: GastoCargado | null
  /** Lo que cargó quien lo compró, guardado en la primera corrección del dueño. */
  original?: GastoCargado | null
  corregidoPor?: string | null
  corregidoEn?: number | null
}

/** Posición de un ítem en la lista de pendientes. */
export const ordenDe = (it: ItemLista) => it.orden ?? it.creadoEn

export const esDueno = (l: Lista, uid: string) => l.duenoUid === uid

/** Acepta el link completo o solo el código. */
export function extraerListaId(texto: string): string | null {
  const t = texto.trim()
  const m = t.match(/[?&]lista=([A-Za-z0-9]{20,})/)
  if (m) return m[1]
  return /^[A-Za-z0-9]{20,}$/.test(t) ? t : null
}

// ---------- Lo que se guarda de un ítem ----------

/** Lo que se escribe al agregar o corregir un ítem. */
export interface DatosItem {
  nombre: string
  cantidad: string
  marca: string
  grupo: string | null
}

/** Nombre, cantidad, marca y grupo como se guardan: recortados al largo que aceptan las reglas, vacío = null. */
export const camposItem = (d: DatosItem) => ({
  nombre: d.nombre.trim().slice(0, 100),
  cantidad: d.cantidad.trim().slice(0, 30) || null,
  marca: d.marca.trim().slice(0, 60) || null,
  grupo: d.grupo,
})

/** Un ítem recién agregado: pendiente, a nombre de quien lo agrega y primero en el orden manual. */
export function nuevoItem(d: DatosItem, uid: string, quien: string, ahora: number): Omit<ItemLista, 'id'> {
  return {
    ...camposItem(d),
    comprado: false,
    agregadoPorUid: uid,
    agregadoPor: quien.slice(0, 60),
    compradoPorUid: null,
    compradoPor: null,
    montoCent: null,
    moneda: null,
    creadoEn: ahora,
    modificadoEn: ahora,
    // Negativo y decreciente: lo último agregado queda primero en el orden manual.
    orden: -ahora,
  }
}

/** Marcar comprado. gasto null = "ya comprado, sin gasto": queda sin monto. */
export const datosCompra = (uid: string, quien: string, gasto: GastoCargado | null, ahora: number) => ({
  comprado: true,
  compradoPorUid: uid,
  compradoPor: quien.slice(0, 60),
  montoCent: gasto?.totalCent ?? null,
  moneda: gasto?.moneda ?? null,
  gasto,
  modificadoEn: ahora,
})

/** Un ítem sin comprar: al volver a pendiente o al pasarlo a una lista nueva (la corrección del dueño se borra). */
export const SIN_COMPRA = {
  comprado: false,
  compradoPorUid: null,
  compradoPor: null,
  montoCent: null,
  moneda: null,
  gasto: null,
  original: null,
  corregidoPor: null,
  corregidoEn: null,
} as const

/** Texto de cantidad del ítem al corregirlo: el número si es más de uno; "1 kg" y similares se respetan. */
function cantidadTexto(antes: string | null, cant: number): string | null {
  if (cant > 1) return String(cant)
  return antes && !/^\d+$/.test(antes.trim()) ? antes : null
}

/**
 * El dueño corrige lo que compró otro miembro. Lo que había cargado esa persona se guarda solo la
 * primera vez (las correcciones siguientes se comparan contra eso).
 */
export function datosCorreccion(it: ItemLista, gasto: GastoCargado, quien: string, original: GastoCargado, ahora: number) {
  return {
    nombre: gasto.descripcion.trim().slice(0, 100),
    marca: gasto.marca?.trim().slice(0, 60) || null,
    cantidad: cantidadTexto(it.cantidad, gasto.cantidad),
    // Comprado sin gasto y corregido sin precio: sigue sin monto.
    montoCent: it.montoCent === null && !gasto.totalCent ? null : gasto.totalCent,
    moneda: gasto.moneda,
    gasto,
    original: it.original ?? original,
    corregidoPor: quien.slice(0, 60),
    corregidoEn: ahora,
    modificadoEn: ahora,
  }
}

/** Total pagado por moneda de los ítems comprados. */
export function totales(lista: ItemLista[]): [Moneda, number][] {
  const t = new Map<Moneda, number>()
  for (const it of lista) if (it.comprado && it.montoCent !== null) t.set(it.moneda ?? 'ARS', (t.get(it.moneda ?? 'ARS') ?? 0) + it.montoCent)
  return [...t.entries()]
}

/** Búsqueda en la lista. Solo mira los pendientes: sirve para encontrar lo que falta comprar. */
export interface FiltrosLista {
  texto: string
  /** uid de quien agregó el ítem. */
  persona: string | null
}
export const SIN_FILTROS_LISTA: FiltrosLista = { texto: '', persona: null }
export const hayFiltrosLista = (f: FiltrosLista) => f.texto.trim() !== '' || f.persona !== null

export function filtrar(lista: ItemLista[], f: FiltrosLista): ItemLista[] {
  const q = normalizar(f.texto)
  return lista.filter(
    (it) =>
      (!q || normalizar(`${it.nombre} ${it.marca ?? ''}`).includes(q)) &&
      (f.persona === null || it.agregadoPorUid === f.persona),
  )
}

// ---------- Orden (por teléfono) ----------

export type { OrdenLista }
const CLAVE_ORDEN = 'billis.ordenLista'

export function leerOrden(): OrdenLista {
  try {
    const o = localStorage.getItem(CLAVE_ORDEN)
    return o === 'alfabetico' || o === 'grupos' ? o : 'manual'
  } catch {
    return 'manual'
  }
}

export function guardarOrden(o: OrdenLista) {
  try {
    localStorage.setItem(CLAVE_ORDEN, o)
  } catch {
    /* sin almacenamiento: dura hasta cerrar */
  }
}

/**
 * Ítems recién agregados por lista: se muestran arriba de todo, sin importar el orden,
 * hasta que se vuelve a elegir un orden. Vive en memoria (sobrevive a abrir el formulario de gasto).
 */
const recientes = new Map<string, string[]>()
export const recientesDe = (listaId: string) => recientes.get(listaId) ?? []
export function marcarReciente(listaId: string, itemId: string) {
  recientes.set(listaId, [itemId, ...recientesDe(listaId)])
}
export const olvidarRecientes = (listaId: string) => recientes.delete(listaId)
