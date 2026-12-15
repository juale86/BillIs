import { useMemo, useRef, useState } from 'react'
import { normalizar, setAjuste } from '../../db/db'
import { avisarError } from '../../lib/avisos'
import type { Datos } from '../../lib/datos'
import { grupoPorId, sugerirGrupo } from '../../lib/grupos'
import { agregarItem, editarItem } from '../../lib/listaCompras'
import { marcarReciente, type ItemLista } from '../../lib/listas'
import { sugerirDescripciones } from '../../lib/sugerencias'

interface Params {
  datos: Datos
  listaId: string
  items: ItemLista[]
  yo: string
  onComprar: (listaId: string, item: ItemLista) => void
}

/** El formulario de arriba de la lista: agregar un ítem o corregir uno (tocándolo), y si se está buscando. */
export function useAgregarItem({ datos, listaId, items, yo, onComprar }: Params) {
  // Qué se muestra debajo de los dos campos: el formulario de agregar o los filtros de búsqueda.
  const [modo, setModo] = useState<'agregar' | 'buscar' | null>(null)
  // Ítem cuyo nombre se está corrigiendo en el campo "Agregar a la lista" (tocándolo).
  const [editando, setEditando] = useState<ItemLista | null>(null)
  const [nuevo, setNuevo] = useState('')
  const [cantidad, setCantidad] = useState('')
  const [marca, setMarca] = useState('')
  // undefined = el grupo lo propone la app; string/null = elegido a mano.
  const [grupoElegido, setGrupoElegido] = useState<string | null | undefined>(undefined)
  const [verSug, setVerSug] = useState(false)
  // Para redibujar al agregar (los recientes viven fuera de React).
  const [, setVersion] = useState(0)
  const refNuevo = useRef<HTMLInputElement>(null)
  const refDetalle = useRef<HTMLDivElement>(null)

  const sugerencias = useMemo(
    () => (verSug ? sugerirDescripciones(datos.movimientos, 'gasto', nuevo).slice(0, 4) : []),
    [verSug, datos.movimientos, nuevo],
  )
  const grupoPropuesto = sugerirGrupo(nuevo, marca, datos.gruposAprendidos, items, datos.grupos)
  const grupoNuevo = grupoElegido === undefined ? grupoPropuesto : grupoElegido

  /** Recuerda en este teléfono el grupo elegido a mano para un producto. */
  function aprender(nombre: string, grupo: string | null) {
    const n = normalizar(nombre)
    if (!n || !grupo) return
    if (datos.gruposAprendidos[n] !== grupo) setAjuste('gruposLista', { ...datos.gruposAprendidos, [n]: grupo })
  }

  /** Tocar un pendiente (o el lápiz): el formulario fijo de arriba, con los datos del ítem para corregirlos. */
  function empezarAEditar(it: ItemLista) {
    setEditando(it)
    setNuevo(it.nombre)
    setCantidad(it.cantidad ?? '')
    setMarca(it.marca ?? '')
    // Con grupo se respeta el que tiene; sin grupo, la app lo propone con el nombre (como al agregar).
    setGrupoElegido(grupoPorId(datos.grupos, it.grupo) ? it.grupo : undefined)
    setModo('agregar')
    requestAnimationFrame(() => {
      // El formulario está fijo arriba: la lista no se mueve.
      refNuevo.current?.focus({ preventScroll: true })
      refNuevo.current?.select()
    })
  }

  /** Sale de la edición y deja el formulario vacío. */
  function terminarDeEditar() {
    setEditando(null)
    setNuevo('')
    setCantidad('')
    setMarca('')
    setGrupoElegido(undefined)
  }

  /** Guarda lo corregido: nombre, cantidad, marca y grupo. El ítem no cambia de lugar. */
  function guardarEdicion() {
    const it = editando
    if (!it || !nuevo.trim()) return
    if (grupoNuevo && grupoNuevo !== it.grupo) aprender(nuevo, grupoNuevo)
    editarItem(listaId, it.id, { nombre: nuevo, cantidad, marca, grupo: grupoNuevo }).catch(() =>
      avisarError('No se pudo guardar el cambio'),
    )
    terminarDeEditar()
    setModo(null)
    refNuevo.current?.blur()
  }

  /** Agrega arriba de todo. comprar: además abre el gasto, por si lo encontraste en el súper. */
  function agregar(comprar: boolean) {
    if (!nuevo.trim()) return
    if (grupoElegido !== undefined) aprender(nuevo, grupoElegido)
    const { id, item, guardado } = agregarItem(listaId, { nombre: nuevo, cantidad, marca, grupo: grupoNuevo }, yo)
    guardado.catch(() => avisarError('No se pudo guardar el ítem'))
    marcarReciente(listaId, id)
    setVersion((v) => v + 1)
    setNuevo('')
    setCantidad('')
    setMarca('')
    setGrupoElegido(undefined)
    if (comprar) onComprar(listaId, item)
    else refNuevo.current?.focus()
  }

  /** Si el foco sale del formulario de agregar sin nada escrito, se cierra. */
  function quizasCerrarAgregar() {
    setTimeout(() => {
      const a = document.activeElement
      const adentro = a === refNuevo.current || !!refDetalle.current?.contains(a)
      if (!adentro && !refNuevo.current?.value.trim()) setModo((m) => (m === 'agregar' ? null : m))
    }, 200)
  }

  return {
    modo,
    setModo,
    editando,
    nuevo,
    setNuevo,
    cantidad,
    setCantidad,
    marca,
    setMarca,
    grupoNuevo,
    setGrupoElegido,
    setVerSug,
    sugerencias,
    refNuevo,
    refDetalle,
    aprender,
    empezarAEditar,
    terminarDeEditar,
    guardarEdicion,
    agregar,
    quizasCerrarAgregar,
  }
}

export type FormItem = ReturnType<typeof useAgregarItem>
