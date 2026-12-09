import { useEffect, useMemo, useRef, useState } from 'react'
import { CamposPromo, type TipoPromo } from './CamposPromo'
import { avisar } from '../lib/avisos'
import { claveMes, nombreMes } from '../lib/calculos'
import { cuotasDeFactura, preguntarSiguientes } from '../lib/facturas'
import { ahora } from '../lib/fecha'
import { confirmar, pedirTexto } from '../lib/dialogos'
import { db, normalizar, nuevoBase, personaPorNombre, uuid } from '../db/db'
import type { GastoCargado, Id, Moneda, Movimiento, Parte, Ubicacion } from '../db/types'
import type { Datos } from '../lib/datos'
import { cambios, ETIQUETA_CAMPO, historialAlEditar, movDeCarga, textoCampo, type CampoCarga } from '../lib/historial'
import { fmt, montoAInput, parseMonto } from '../lib/money'
import { miParte, totalConPromo } from '../lib/promo'
import { leerNumero } from '../lib/cantidad'
import { usePromo } from './usePromo'
import { guardarSesion, sesionActual, ultimoPagador } from '../lib/sesion'
import { sugerirCategoria, sugerirDescripciones, sugerirLugares, sugerirMarcas, ultimoPrecio } from '../lib/sugerencias'
import { lugarCercano, obtenerUbicacion } from '../lib/ubicacion'
import { BotonCerrar } from './BotonCerrar'
import { MetodoCuotas } from './MetodoCuotas'
import { CampoEtiquetas } from './CampoEtiquetas'
import { HistorialMov } from './HistorialMov'
import { CamposFactura } from './CamposFactura'
import { CampoLugar } from './CampoLugar'
import { FechaMov } from './FechaMov'
import { FilaProducto } from './FilaProducto'
import { CampoMonto } from './CampoMonto'
import { BotonesForm } from './BotonesForm'

type TipoForm = 'gasto' | 'ingreso'

/** El dueño de una lista corrige lo que compró otro miembro: el mismo formulario, pero se guarda en la lista. */
export interface Correccion {
  /** Quién lo compró. */
  quien: string
  /** Lo que tiene cargado ahora (con las correcciones anteriores). */
  actual: GastoCargado
  /** Lo que cargó quien lo compró: los cambios se muestran siempre contra esto. */
  original: GastoCargado
  corregidoPor: string | null
  corregidoEn: number | null
  /** Se marcó comprado sin gasto: se puede dejar sin precio. */
  sinMonto: boolean
  onGuardar: (g: GastoCargado) => void
}

interface Props {
  datos: Datos
  tipoInicial: TipoForm
  editando?: Movimiento
  /** Datos iniciales (ej. desde la lista de compras). */
  prefill?: { descripcion: string; marca?: string; cantidad?: number; listaItem?: Movimiento['listaItem']; agregadoPor?: string }
  /** 'lista': se abrió tocando un ítem de la lista de compras (Cancelar / Guardar, vuelve a la lista). */
  contexto?: 'lista'
  onCerrar: () => void
  onBorrar?: (m: Movimiento) => void
  /** Se llama con el movimiento guardado (alta o edición). */
  onGuardadoMov?: (m: Movimiento) => void
  /** Mes que se está viendo: si lo guardado cae en otro, el aviso ofrece ir a verlo. */
  mes?: number
  setMes?: (mes: number) => void
  /** "Guardar y pagar": abre Pagar para esa compra. */
  onPagar?: (compraId: string) => void
  /** Abre el cambio de moneda (solo con "Usar otras monedas"). */
  onCambio?: () => void
  /** "Ya comprado, sin gasto" (solo desde la lista). */
  onSinGasto?: () => void
  correccion?: Correccion
}





export function FormMovimiento({
  datos,
  tipoInicial,
  editando,
  prefill,
  contexto,
  onCerrar,
  onBorrar,
  onGuardadoMov,
  mes,
  setMes,
  onPagar,
  onCambio,
  onSinGasto,
  correccion,
}: Props) {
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
  const campoEtiquetas = <CampoEtiquetas valor={etiquetas} onCambio={setEtiquetas} todas={datos.etiquetas} />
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
  const contado = esGasto ? totalConPromo(precioCent ?? 0, cant, promo) : (precioCent ?? 0)
  const ahorro = esGasto && promo ? (precioCent ?? 0) * cant - contado : 0
  // Método, cuotas, pagador y tu parte se eligen en Pagar; al editar se conservan como están.
  // Si el gasto tenía interés de cuotas y el precio no cambió, se mantiene el total financiado.
  const cuotasPrev = esGasto && moneda === 'ARS' ? editando?.cuotas : undefined
  const conInteres = !!cuotasPrev?.precioContadoCent && cuotasPrev.precioContadoCent === contado
  const total = conInteres ? editando!.totalCent : contado
  const cuotas = cuotasPrev && { cantidad: cuotasPrev.cantidad, precioContadoCent: conInteres ? contado : undefined }
  const parte: Parte = editando?.parte ?? { modo: 'todo' }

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
  /** Debajo de los campos cambiados, lo que se había cargado. */
  const antes = (...campos: CampoCarga[]) =>
    referencia &&
    campos
      .filter((c) => distintos.has(c))
      .map((c) => (
        <p key={c} className="antes">
          {ETIQUETA_CAMPO[c]} {quienCargo}: <span>{textoCampo(c, referencia)}</span>
        </p>
      ))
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

  /** La X: si hay algo escrito sin guardar, pregunta antes de perderlo. */
  async function cerrar() {
    if (escrito !== escritoAlAbrir) {
      const ok = await confirmar({
        titulo: editando ? '¿Descartar los cambios?' : `¿Descartar este ${esGasto ? 'gasto' : 'ingreso'}?`,
        texto: 'Lo que escribiste no se guarda.',
        boton: 'Descartar',
        peligro: true,
      })
      if (!ok) return
    }
    onCerrar()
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
    ((!!sesion.lugar && normalizar(sesion.lugar) !== normalizar(lugar)) ||
      !movimientos.some((m) => m.tipo === 'gasto' && m.compraId === sesion.compraId))

  // La factura es solo para un gasto nuevo cargado a mano (no desde la lista ni corrigiendo).
  const puedeFactura = esGasto && !editando && !correccion && contexto !== 'lista'
  const factura = puedeFactura && esFactura
  const nFactura = Math.min(60, Math.max(1, Math.round(leerNumero(cuotasFactura, 1))))

  /** otro: después de guardar deja el formulario listo para otro gasto. */
  async function guardar(otro: boolean, pagar = false) {
    setError('')
    if (!descripcion.trim()) return setError(esGasto ? 'Falta el producto' : 'Falta el concepto')
    const sinPrecioOk = correccion?.sinMonto && !precio.trim()
    if (!sinPrecioOk && (precioCent === null || precioCent <= 0)) return setError(esGasto ? 'Falta el precio' : 'Falta el monto')
    if (pf.faltaTotal) return setError('Escribí el total que pagaste con la promo')

    // Corrigiendo lo que compró otro: se guarda en la lista (sin esperar a la señal) y su teléfono lo aplica.
    if (correccion) {
      if (cambios(correccion.actual, carga).length) {
        correccion.onGuardar(carga)
        avisar('Corrección guardada')
      }
      return onCerrar()
    }

    setGuardando(true)
    try {
      // Un gasto nuevo queda con el último pagador hasta que se paga la compra.
      let pagadorId = editando?.pagadorId
      if (esGasto && !pagadorId) {
        const ult = ultimoPagador() ?? nombreYo
        const esYo = normalizar(ult) === normalizar(nombreYo)
        pagadorId = esYo && yo ? yo.id : (await personaPorNombre(ult)).id
      }
      const contraparteId = esGasto ? editando?.contraparteId : undefined
      // Todo gasto nuevo es parte de la compra en curso: método, cuotas, pagador y tu parte se eligen al "Pagar".
      // Hasta entonces queda con el último pagador y "Todo" como tu parte.
      const enCompra = esGasto && !editando
      let compraId = esGasto ? editando?.compraId : undefined
      if (enCompra)
        compraId = sesion.lugar && normalizar(sesion.lugar) !== normalizar(lugar) ? uuid() : sesion.compraId
      const t = ahora()
      const base = editando
        ? { id: editando.id, creadoEn: editando.creadoEn, modificadoEn: t, borradoEn: null }
        : nuevoBase()
      const mov: Movimiento = {
        ...base,
        tipo,
        descripcion: descripcion.trim(),
        descripcionNorm: normalizar(descripcion),
        marca: esGasto && marca.trim() ? marca.trim() : undefined,
        comentario: comentario.trim() || undefined,
        categoriaId: categoriaId || undefined,
        cantidad: esGasto ? cant : 1,
        precioUnitCent: precioCent ?? 0,
        promo: esGasto ? promo : undefined,
        totalCent: total,
        moneda,
        fecha,
        lugar: lugar.trim() || undefined,
        ubicacion: esGasto ? ubicacion : undefined,
        metodoPagoId: enCompra ? undefined : metodoPagoId || undefined,
        pagadorId,
        contraparteId,
        parte: esGasto ? parte : undefined,
        miParteCent: esGasto ? miParte(total, parte) : undefined,
        cuotas: esGasto ? cuotas : undefined,
        compraId,
        listaItem: editando?.listaItem ?? prefill?.listaItem,
        factura: editando?.factura,
        nroFactura: (factura || editando?.factura) && nroFactura.trim() ? nroFactura.trim() : undefined,
        porPagar: editando?.porPagar,
        etiquetas: etiquetas.length ? etiquetas : undefined,
      }
      // Factura: una por mes, cada una su propia "compra" por pagar, fuera de la compra en curso.
      if (factura) {
        await db.movimientos.bulkPut(cuotasDeFactura(mov, nFactura, yo?.id ?? pagadorId))
        const mesFactura = claveMes(fecha)
        const ver = mes !== undefined && setMes && mesFactura !== mes ? () => setMes(mesFactura) : undefined
        avisar(
          nFactura > 1
            ? `Factura guardada: ${nFactura} cuotas de ${fmt(total, moneda)}, por pagar`
            : `Factura guardada por pagar: ${fmt(total, moneda)}`,
          ver,
          ver && 'Ver',
        )
        return onCerrar()
      }
      // Editando: se guarda lo primero que se cargó y quién hizo el último cambio.
      // Factura en cuotas: lo que cambió se puede llevar también a las cuotas que siguen.
      let siguientes: Movimiento[] = []
      if (editando) {
        mov.historial = historialAlEditar(editando, mov, nombreYo, categorias)
        siguientes = (await preguntarSiguientes(movimientos, editando, mov)).map(([antes, nueva]) => ({
          ...nueva,
          historial: historialAlEditar(antes, nueva, nombreYo, categorias),
        }))
      }
      await db.movimientos.bulkPut([mov, ...siguientes])
      onGuardadoMov?.(mov)
      // En otro mes no se vería en la lista: el aviso lo dice y lleva a ese mes.
      const otroMes = mes !== undefined && setMes && claveMes(fecha) !== mes ? claveMes(fecha) : null
      const verMes = otroMes === null ? undefined : () => setMes!(otroMes)
      const enMes = otroMes === null ? '' : ` en ${nombreMes(otroMes)}`

      if (editando) {
        if (siguientes.length) avisar(`Factura cambiada: ${siguientes.length + 1} cuotas`)
        if (otroMes !== null && claveMes(editando.fecha) !== claveMes(fecha)) avisar(`Movido a ${nombreMes(otroMes)}`, verMes, 'Ver')
        return onCerrar()
      }

      if (enCompra && compraId) {
        const nueva = { compraId, lugar: lugar.trim(), ubicacion, fecha: fechaManual ? fecha : undefined }
        guardarSesion(nueva)
        setSesion({ ...nueva, ultimaActividad: ahora() })
      }
      avisar(`${tipo === 'gasto' ? 'Gasto' : 'Ingreso'} guardado${enMes}: ${fmt(total, moneda)}`, verMes, verMes && 'Ver')
      if (otro) limpiarParaOtro()
      else onCerrar()
      if (pagar && compraId) onPagar?.(compraId)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        guardar(!editando && !correccion && contexto !== 'lista')
      }}
    >
      <header className="form-cab">
        {correccion ? (
          <h2 className="tipo tipo-fijo tipo-gasto">
            <span className="tipo-texto">Corregir lo que compró {correccion.quien}</span>
          </h2>
        ) : editando || contexto === 'lista' ? (
          // Editando o comprando de la lista el tipo ya está decidido: solo el título, sin switch.
          <h2 className={'tipo tipo-fijo tipo-' + tipo}>
            <span className="tipo-texto">{editando ? 'Editar' : 'Nuevo'} {esGasto ? 'gasto' : 'ingreso'}</span>
          </h2>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={!esGasto}
            aria-label="Es un ingreso"
            className={'tipo tipo-' + tipo}
            onClick={() => cambiarTipo(esGasto ? 'ingreso' : 'gasto')}
          >
            <span className="tipo-pista" aria-hidden="true">
              <span className="tipo-bola" />
            </span>
            <span className="tipo-texto">Nuevo {esGasto ? 'gasto' : 'ingreso'}</span>
          </button>
        )}
        <BotonCerrar onClick={cerrar} />
      </header>

      <div className="campos">
        {monedas.length > 1 && onCambio && !editando && !correccion && contexto !== 'lista' && (
          <button type="button" className="enlace" onClick={onCambio}>
            {monedas.length === 2 && monedas[1] === 'USD'
              ? '¿Vendiste o compraste dólares? Cargá un cambio de moneda'
              : '¿Cambiaste plata a otra moneda? Cargá un cambio de moneda'}
          </button>
        )}
        {contexto === 'lista' && onSinGasto && (
          <button type="button" className="enlace" onClick={onSinGasto}>
            Ya comprado, sin gasto
          </button>
        )}
        <FilaProducto
          refDesc={refDesc}
          esGasto={esGasto}
          descripcion={descripcion}
          onDescripcion={(d) => {
            setDescripcion(d)
            setVerSugDesc(true)
            // La categoría se va completando mientras se escribe, hasta que la elijas a mano.
            if (!categoriaManual) {
              const c = d.trim() ? sugerirCategoria(movimientos, tipo, d, lugar, dicc) : undefined
              if (c || !d.trim()) setCategoriaId(c ?? '')
            }
          }}
          sugerencias={sugDesc}
          onVerSugerencias={setVerSugDesc}
          onElegir={elegirDescripcion}
          onSiguiente={() => {
            setVerSugDesc(false)
            refPrecio.current?.focus()
            // Si conoce el último precio lo completa y lo deja seleccionado para escribir encima.
            if (descripcion.trim()) autocompletar(descripcion, marca, lugar, true)
          }}
          onSalir={() => {
            setVerSugDesc(false)
            if (descripcion.trim() && !precio) autocompletar(descripcion, marca, lugar, false)
          }}
          marca={marca}
          onMarca={setMarca}
          chipsMarca={chipsMarca}
          onElegirMarca={(m) => {
            setMarca(m)
            autocompletar(descripcion, m, lugar, true)
          }}
          onSalirMarca={() => autocompletar(descripcion, marca, lugar, false)}
          cantidad={cantidad}
          onCantidad={setCantidad}
        />
        {antes('descripcion', 'marca', 'cantidad')}

        <div className="fila fila-base">
          <CampoMonto
            refMonto={refPrecio}
            tipo={tipo}
            etiqueta={esGasto ? (cant > 1 ? 'Precio unitario' : 'Precio') : 'Monto'}
            valor={precio}
            onValor={(v) => {
              setPrecio(v)
              setPrecioTocado(true)
            }}
            moneda={moneda}
            monedas={opcionesMoneda}
            onMoneda={setMoneda}
          />
          <FechaMov
            fecha={fecha}
            vence={factura}
            conAhora={fechaManual && !editando && !correccion && !factura}
            onFecha={(t) => {
              setFecha(t)
              setFechaManual(true)
            }}
            onAhora={() => {
              setFecha(ahora())
              setFechaManual(false)
            }}
          />
        </div>
        {antes('precioUnitCent', 'moneda', 'fecha')}

        {esGasto && !verPromo && (
          <button type="button" className="enlace" onClick={() => setVerPromo(true)}>
            + Promo
          </button>
        )}

        {esGasto && verPromo && (
          <CamposPromo tipo={pf.tipo} a={pf.a} b={pf.b} onTipo={elegirPromo} onA={pf.setA} onB={pf.setB} />
        )}

        {esGasto && (cant > 1 || promo) && precioCent !== null && (
          // Con cantidad, el precio de arriba es por unidad: el total se ve más grande.
          <p className={'calculo' + (cant > 1 ? ' destacado' : '')}>
            Total {fmt(contado, moneda)}
            {cant > 1 && <>, {fmt(Math.round(contado / cant), moneda)} c/u</>}
            {ahorro > 0 && <>, ahorrás {fmt(ahorro, moneda)}</>}
          </p>
        )}
        {antes('promo', 'totalCent')}

        <CamposFactura
          puede={puedeFactura}
          activa={esFactura}
          onActiva={setEsFactura}
          cuotas={cuotasFactura}
          onCuotas={setCuotasFactura}
          n={nFactura}
          fecha={fecha}
          montoCent={contado}
          moneda={moneda}
          editando={editando}
          nro={nroFactura}
          onNro={setNroFactura}
        />

        <div className="fila">
          <label className="campo crece">
            <select
              aria-label="Categoría"
              value={categoriaId}
              onChange={(e) => {
                if (e.target.value === '+') return void agregarOpcion('categoria')
                setCategoriaId(e.target.value)
                setCategoriaManual(true)
              }}
            >
              <option value="">Categoría</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
              <option value="+">+ Nueva…</option>
            </select>
          </label>
          {!correccion && esGasto && campoEtiquetas}
          {!esGasto && (
            <MetodoCuotas
              etiqueta="Medio de cobro"
              sinEtiqueta
              vacio="Medio de cobro"
              // Con tarjeta se paga, no se cobra: Crédito y Débito no se ofrecen (salvo que ya lo tenga).
              metodos={metodos.filter((m) => !/^(credito|debito)\b/.test(normalizar(m.nombre)) || m.id === metodoPagoId)}
              metodoId={metodoPagoId}
              onMetodo={setMetodoPagoId}
              onNuevoMetodo={() => void agregarOpcion('metodo')}
            />
          )}
        </div>
        {antes('categoria')}
        {/* En un ingreso, el renglón de la categoría ya lleva el medio de cobro: las etiquetas van abajo. */}
        {!correccion && !esGasto && campoEtiquetas}

        <CampoLugar
          lugar={lugar}
          esGasto={esGasto}
          conUbicacion={esGasto && !correccion}
          ubicacion={ubicacion}
          ubicando={ubicando}
          sugerencias={sugLugares}
          onLugar={setLugar}
          onListo={(l) => autocompletar(descripcion, marca, l, false)}
          onUbicar={ubicar}
          onUbicacion={setUbicacion}
        />
        {antes('lugar')}
        {esGasto && !correccion && !factura && (
          <p className="nota">
            {editando
              ? 'Método de pago, cuotas, pagador y tu parte se cambian tocando el Total de la compra.'
              : empiezaCompra && onPagar && contexto !== 'lista'
                ? 'Método de pago, cuotas, pagador y tu parte se eligen después de "Guardar y pagar". Para cargar varios productos de la misma compra, usá "Guardar y agregar otro".'
                : 'Método de pago, cuotas, pagador y tu parte se eligen al tocar Pagar.'}
          </p>
        )}

        {/* Al cargar se omiten: se eligen en Pagar. Al editar un gasto se pueden corregir acá. */}

        <label className="campo">
          <input
            value={comentario}
            placeholder="Comentario - Opcional"
            aria-label="Comentario"
            autoComplete="off"
            onChange={(e) => setComentario(e.target.value)}
          />
        </label>
        {antes('comentario')}

        {error && <p className="error">{error}</p>}

        {(editando || correccion) && <HistorialMov editando={editando} correccion={correccion} yo={nombreYo} categorias={categorias} />}

        {editando && onBorrar && (
          <button type="button" className="peligro" onClick={() => onBorrar(editando)}>
            Borrar movimiento
          </button>
        )}
        {prefill?.agregadoPor && <p className="nota agregado-por">Lo agregó a la lista {prefill.agregadoPor}</p>}
      </div>

      <BotonesForm
        modo={correccion ? 'correccion' : editando ? 'editando' : factura ? 'factura' : contexto === 'lista' ? 'lista' : 'nuevo'}
        guardando={guardando}
        pagarAlGuardar={empiezaCompra && !!onPagar}
        onGuardar={(pagar) => guardar(false, pagar)}
      />
    </form>
  )
}
