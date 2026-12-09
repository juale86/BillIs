import { useEffect, useMemo, useRef, useState } from 'react'
import type { TipoPromo } from './CamposPromo'
import { ahora } from '../lib/fecha'
import { pedirTexto } from '../lib/dialogos'
import { db, normalizar, nuevoBase } from '../db/db'
import type { GastoCargado, Id, Moneda, Movimiento, Ubicacion } from '../db/types'
import { cambios, movDeCarga } from '../lib/historial'
import { montoAInput, parseMonto } from '../lib/money'
import { leerNumero } from '../lib/cantidad'
import { esOtroLugar, montosDelForm } from '../lib/armarMovimiento'
import { usePromo } from './usePromo'
import { sesionActual } from '../lib/sesion'
import { sugerirCategoria, sugerirDescripciones, sugerirLugares, sugerirMarcas, ultimoPrecio } from '../lib/sugerencias'
import { lugarCercano, obtenerUbicacion } from '../lib/ubicacion'
import type { PropsForm, TipoForm } from './FormMovimiento'

/** El estado del formulario de gasto o ingreso, lo que se calcula en vivo y lo que hacen sus campos. */
export function useFormMovimiento({
  datos,
  tipoInicial,
  editando,
  prefill,
  contexto,
  correccion,
}: Pick<PropsForm, 'datos' | 'tipoInicial' | 'editando' | 'prefill' | 'contexto' | 'correccion'>) {
  const { movimientos, metodos, categorias, yo, monedas } = datos
  // Para adivinar la categoría por el nombre, como el grupo en la lista.
  const dicc = { categorias, grupos: datos.grupos, aprendidos: datos.gruposAprendidos }
  const nombreYo = yo?.nombre ?? 'Yo'
  // Compra en curso: se mantiene entre guardados hasta "Pagar" (o 2 h sin actividad).
  const [sesion, setSesion] = useState(sesionActual)
  // Valores con que arranca: el movimiento que se edita o lo que tiene cargado el ítem que se corrige.
  const [ini] = useState<Partial<Movimiento> | undefined>(() =>
    editando || !correccion ? editando : movDeCarga(correccion.actual, categorias),
  )

  const [tipo, setTipo] = useState<TipoForm>(ini ? (ini.tipo === 'ingreso' ? 'ingreso' : 'gasto') : tipoInicial)
  const [descripcion, setDescripcion] = useState(ini?.descripcion ?? prefill?.descripcion ?? '')
  const [verSugDesc, setVerSugDesc] = useState(false)
  const [marca, setMarca] = useState(ini?.marca ?? prefill?.marca ?? '')
  const [comentario, setComentario] = useState(ini?.comentario ?? '')
  const [precio, setPrecio] = useState(() => {
    if (ini) return ini.precioUnitCent ? montoAInput(ini.precioUnitCent) : ''
    const ult = prefill && ultimoPrecio(movimientos, prefill.descripcion, prefill.marca ?? '', sesion.lugar)
    return ult ? montoAInput(ult.cent) : ''
  })
  const [precioTocado, setPrecioTocado] = useState(!!ini)
  // Vacío = 1: así se ve el placeholder "Cant". Solo se escribe cuando es más de uno.
  const [cantidad, setCantidad] = useState(() => {
    const c = ini?.cantidad ?? prefill?.cantidad ?? 1
    return c > 1 ? String(c) : ''
  })
  const [verPromo, setVerPromo] = useState(!!ini?.promo)
  // Factura: se carga por pagar, una por mes durante las cuotas que se indiquen; la fecha es el vencimiento.
  const [esFactura, setEsFactura] = useState(false)
  const [cuotasFactura, setCuotasFactura] = useState('1')
  const [nroFactura, setNroFactura] = useState(editando?.nroFactura ?? '')
  // La promo: su tipo y los números escritos (pf) y la promo que resulta.
  const pf = usePromo(ini?.promo)
  const promo = pf.promo
  const [categoriaId, setCategoriaId] = useState<Id | ''>(
    () =>
      ini?.categoriaId ??
      (prefill ? sugerirCategoria(movimientos, 'gasto', prefill.descripcion, sesion.lugar, dicc) : undefined) ??
      '',
  )
  const [categoriaManual, setCategoriaManual] = useState(!!ini?.categoriaId)
  const [lugar, setLugar] = useState(ini ? (ini.lugar ?? '') : tipoInicial === 'gasto' ? sesion.lugar : '')
  const [ubicacion, setUbicacion] = useState<Ubicacion | undefined>(() =>
    ini ? ini.ubicacion : tipoInicial === 'gasto' ? sesion.ubicacion : undefined,
  )
  const [ubicando, setUbicando] = useState(false)
  const [fecha, setFecha] = useState(() => ini?.fecha ?? sesion.fecha ?? Date.now())
  const [fechaManual, setFechaManual] = useState(!!ini || sesion.fecha !== undefined)
  const [metodoPagoId, setMetodoPagoId] = useState<Id | ''>(ini?.metodoPagoId ?? '')
  // Uno nuevo arranca en la moneda del último que cargaste (en un viaje, reales), si sigue activa.
  const [moneda, setMoneda] = useState<Moneda>(() => {
    if (ini?.moneda) return ini.moneda
    const ultimo = movimientos.reduce<Movimiento | undefined>(
      (u, m) => ((m.tipo === 'gasto' || m.tipo === 'ingreso') && (!u || m.creadoEn > u.creadoEn) ? m : u),
      undefined,
    )
    return ultimo && monedas.includes(ultimo.moneda) ? ultimo.moneda : 'ARS'
  })
  // Al corregir uno en una moneda que ya no está activa, se sigue ofreciendo.
  const opcionesMoneda = monedas.includes(moneda) ? monedas : [...monedas, moneda]
  // Etiquetas: las que tiene, o la fija (ej. "Brasil" durante el viaje) en uno nuevo.
  const [etiquetas, setEtiquetas] = useState<string[]>(() => ini?.etiquetas ?? (!ini && datos.etiquetaFija ? [datos.etiquetaFija] : []))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  // Lo que se escribió: si cambió desde que se abrió (o desde "Guardar y agregar otro"), cerrar pregunta.
  const escrito = JSON.stringify([descripcion, marca, comentario, precio, cantidad, ...pf.escrito])
  const [escritoAlAbrir, setEscritoAlAbrir] = useState(escrito)

  const refDesc = useRef<HTMLInputElement>(null)
  const refPrecio = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (ini) return
    // Desde la lista la descripción ya viene: se arranca por el precio.
    const r = prefill ? refPrecio.current : refDesc.current
    r?.focus()
    if (prefill) r?.select()
  }, [ini, prefill])

  const esGasto = tipo === 'gasto'

  // ---- Cálculos en vivo ----
  const precioCent = parseMonto(precio)
  const cant = Math.max(1, Math.round(leerNumero(cantidad, 1)))
  // Método, cuotas, pagador y tu parte se eligen en Pagar; al editar se conservan como están.
  const { contado, ahorro, total, cuotas } = montosDelForm({ esGasto, precioCent, cantidad: cant, promo, moneda, editando })

  // ---- Sugerencias ----
  const sugDesc = useMemo(
    () => (verSugDesc ? sugerirDescripciones(movimientos, tipo, descripcion) : []),
    [verSugDesc, movimientos, tipo, descripcion],
  )
  const sugLugares = useMemo(() => sugerirLugares(movimientos, tipo), [movimientos, tipo])
  const sugMarcas = useMemo(() => (esGasto ? sugerirMarcas(movimientos, descripcion) : []), [esGasto, movimientos, descripcion])
  const cats = [
    ...categorias.filter((c) => c.tipo === tipo),
    // Corrigiendo: la categoría de quien lo compró, aunque no esté entre las tuyas.
    ...(categoriaId.startsWith('~') ? [{ id: categoriaId, nombre: categoriaId.slice(1) }] : []),
  ]
  const nombreCategoria = categoriaId.startsWith('~')
    ? categoriaId.slice(1)
    : (categorias.find((c) => c.id === categoriaId)?.nombre ?? null)

  // ---- Lo que se cargó antes ----
  // Corrigiendo: contra lo que cargó quien lo compró. Editando lo tuyo: contra lo primero que cargaste.
  const referencia = correccion?.original ?? editando?.historial?.original
  const carga: GastoCargado = {
    descripcion: descripcion.trim(),
    marca: (esGasto && marca.trim()) || null,
    cantidad: esGasto ? cant : 1,
    precioUnitCent: precioCent ?? 0,
    promo: (esGasto && promo) || null,
    totalCent: total,
    moneda,
    fecha,
    lugar: lugar.trim() || null,
    comentario: comentario.trim() || null,
    categoria: nombreCategoria,
    cargadoEn: referencia?.cargadoEn ?? editando?.creadoEn ?? 0,
  }
  const distintos = new Set(referencia ? cambios(referencia, carga) : [])
  const quienCargo = correccion ? `que cargó ${correccion.quien}` : 'que cargaste'
  // Dentro del campo Marca: las que coinciden con lo escrito (hasta 3); al elegir una, las otras se van.
  const chipsMarca = useMemo(() => {
    const q = normalizar(marca)
    return sugMarcas.filter((m) => normalizar(m) !== q && normalizar(m).includes(q)).slice(0, 3)
  }, [sugMarcas, marca])

  function autocompletar(desc: string, mar: string, lug: string, enfocarPrecio: boolean) {
    if (!categoriaManual) {
      const c = sugerirCategoria(movimientos, tipo, desc, lug, dicc)
      if (c) setCategoriaId(c)
    }
    if (!esGasto || precioTocado) return
    const ult = ultimoPrecio(movimientos, desc, mar, lug)
    if (!ult) return
    setPrecio(montoAInput(ult.cent))
    if (monedas.includes(ult.moneda)) setMoneda(ult.moneda)
    if (enfocarPrecio) {
      requestAnimationFrame(() => {
        refPrecio.current?.focus()
        refPrecio.current?.select()
      })
    }
  }

  function elegirDescripcion(d: string) {
    setDescripcion(d)
    setVerSugDesc(false)
    autocompletar(d, marca, lugar, true)
  }

  function cambiarTipo(t: TipoForm) {
    if (t === tipo) return
    setTipo(t)
    setCategoriaId('')
    setCategoriaManual(false)
    if (!editando) {
      setLugar(t === 'gasto' ? sesion.lugar : '')
      setUbicacion(t === 'gasto' ? sesion.ubicacion : undefined)
    }
  }

  /** Toma la posición del GPS; si ya compraste cerca y no hay lugar escrito, lo completa. */
  async function ubicar() {
    setUbicando(true)
    setError('')
    try {
      const u = await obtenerUbicacion()
      setUbicacion(u)
      const cerca = lugar.trim() ? null : lugarCercano(movimientos, u)
      if (cerca) {
        setLugar(cerca)
        autocompletar(descripcion, marca, cerca, false)
      }
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setUbicando(false)
    }
  }

  function elegirPromo(t: TipoPromo) {
    const sug = pf.elegir(t)
    if (cant < sug) setCantidad(String(sug))
  }

  async function agregarOpcion(cual: 'metodo' | 'categoria') {
    const nombre = await pedirTexto({ titulo: cual === 'metodo' ? 'Nuevo método de pago' : 'Nueva categoría', boton: 'Agregar' })
    if (!nombre) return
    const base = nuevoBase()
    const id = base.id
    if (cual === 'metodo') {
      await db.metodosPago.add({ ...base, nombre })
      setMetodoPagoId(id)
    } else {
      await db.categorias.add({ ...base, nombre, tipo })
      setCategoriaId(id)
      setCategoriaManual(true)
    }
  }

  function limpiarParaOtro() {
    setEscritoAlAbrir(JSON.stringify(['', '', '', '', '', '', '', '']))
    setDescripcion('')
    setMarca('')
    setComentario('')
    setPrecio('')
    setPrecioTocado(false)
    setCantidad('')
    setVerPromo(false)
    pf.limpiar()
    setCategoriaId('')
    setCategoriaManual(false)
    // Las etiquetas quedan: el siguiente producto suele ser de lo mismo (el viaje).
    if (!fechaManual) setFecha(ahora())
    setError('')
    refDesc.current?.focus()
  }

  // Un gasto que empieza compra (no hay otra en curso, o es en otro lugar) se paga enseguida:
  // "Guardar y pagar". Si ya hay ítems en curso, "Guardar" lo suma y se paga todo junto al final.
  const empiezaCompra =
    esGasto &&
    (esOtroLugar(sesion.lugar, lugar) ||
      !movimientos.some((m) => m.tipo === 'gasto' && m.compraId === sesion.compraId))

  // La factura es solo para un gasto nuevo cargado a mano (no desde la lista ni corrigiendo).
  const puedeFactura = esGasto && !editando && !correccion && contexto !== 'lista'
  const factura = puedeFactura && esFactura
  const nFactura = Math.min(60, Math.max(1, Math.round(leerNumero(cuotasFactura, 1))))

  return {
    agregarOpcion, ahorro, autocompletar, cambiarTipo, cant, cantidad, carga, categoriaId, categoriaManual,
    categorias, cats, chipsMarca, comentario, contado, cuotas, cuotasFactura, descripcion, dicc, distintos,
    elegirDescripcion, elegirPromo, empiezaCompra, error, esFactura, esGasto, escrito, escritoAlAbrir, etiquetas,
    factura, fecha, fechaManual, guardando, limpiarParaOtro, lugar, marca, metodoPagoId, metodos, moneda, monedas,
    movimientos, nFactura, nombreYo, nroFactura, opcionesMoneda, pf, precio, precioCent, promo, puedeFactura,
    quienCargo, refDesc, refPrecio, referencia, sesion, setCantidad, setCategoriaId, setCategoriaManual,
    setComentario, setCuotasFactura, setDescripcion, setError, setEsFactura, setEtiquetas, setFecha,
    setFechaManual, setGuardando, setLugar, setMarca, setMetodoPagoId, setMoneda, setNroFactura, setPrecio,
    setPrecioTocado, setSesion, setUbicacion, setVerPromo, setVerSugDesc, sugDesc, sugLugares, tipo, total,
    ubicacion, ubicando, ubicar, verPromo, yo
  }
}

export type FormEstado = ReturnType<typeof useFormMovimiento>
