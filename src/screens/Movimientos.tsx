import { Fragment, lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fmtFecha, fmtHora } from '../lib/fecha'
import { confirmar } from '../lib/dialogos'
import { NombreItem } from '../components/NombreItem'
import { textoCantidad } from '../lib/cantidad'
import { BotonOrden } from '../components/BotonOrden'
import type { Otros } from '../components/CompradosDeOtros'
import { BotonLupa, Buscador } from '../components/Buscador'
import { normalizar, setAjuste } from '../db/db'
import type { Movimiento } from '../db/types'
import { claveCompra, claveMes } from '../lib/calculos'
import type { Datos } from '../lib/datos'
import { fmt, simbolo } from '../lib/money'
import { nombreMetodo } from '../lib/metodos'
import { CLAVE_FIJA } from '../lib/etiquetas'
import { IconoPin } from '../components/IconoPin'
import { hayFiltrosMov, PERIODOS, SIN_FILTROS_MOV, type FiltrosMov } from '../lib/filtrosMov'
import { agruparPorDia, montosCompra, movsVisibles, renglonesDe, repartirAjenos, resumenBusqueda, seccionesDe } from '../lib/listadoMovs'
import type { OrdenLista } from '../lib/orden'
import { firebaseConfig } from '../lib/firebase-config'
import type { ItemLista } from '../lib/listas'
import { aplicarCorreccion } from '../lib/historial'
import { describirPromo } from '../lib/promo'
import { SelectorMes } from './SelectorMes'

interface Props {
  datos: Datos
  mes: number
  setMes: (m: number) => void
  onEditar: (m: Movimiento) => void
  onBorrar: (m: Movimiento) => void
  /** Abre el pago de una compra (en curso o ya pagada) por su clave. */
  onPagar: (clave: string) => void
  /** Clave de la compra en curso, si hay. */
  compraEnCurso: string | null
  buscando: boolean
  /** Botones al lado del mes (alertas, lupa). */
  acciones: ReactNode
  /** Se muestra debajo del mes (alertas abiertas). */
  panel?: ReactNode
  filtros: FiltrosMov
  setFiltros: (f: FiltrosMov) => void
  /** El dueño de una lista corrige lo que compró otro miembro (formulario de gasto completo). */
  onCorregir: (listaId: string, item: ItemLista) => void
}

const CompradosDeOtros = lazy(() => import('../components/CompradosDeOtros'))

// Con el año solo si no es el actual (la búsqueda puede traer meses de antes).
const fmtDia = (t: number) =>
  new Date(t).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(new Date(t).getFullYear() !== new Date().getFullYear() && { year: 'numeric' }),
  })
/** Una factura vencida: antes de hoy y sin pagar. */
const vencida = (m: Movimiento) => !!m.porPagar && m.fecha < new Date().setHours(0, 0, 0, 0)
/** "vence 16/11" o, si ya pasó sin pagar, "venció 10/11". */
const fmtVence = (m: Movimiento) =>
  (vencida(m) ? 'venció ' : 'vence ') + fmtFecha(m.fecha)

export function Movimientos(props: Props) {
  const { datos, mes, setMes, onEditar, onBorrar, onPagar, compraEnCurso, buscando, acciones, panel, filtros, setFiltros, onCorregir } =
    props
  const { movimientos, personas, categorias, metodos, yo } = datos
  // El mes actual, calculado una vez al abrir (no en cada render).
  const [hoy] = useState(() => claveMes(Date.now()))
  const nombre = (id?: string) => personas.find((p) => p.id === id)?.nombre ?? ''
  /** El método de un gasto, con el titular si la tarjeta es de otra persona ("Visa (Ana)"). */
  const metodoDe = (m: Movimiento) => {
    const x = metodos.find((y) => y.id === m.metodoPagoId)
    return x && nombreMetodo(x, personas, yo?.id)
  }

  const visibles = useMemo(() => movsVisibles(movimientos, filtros, mes, hoy, yo?.id), [movimientos, filtros, mes, hoy, yo?.id])
  /** Días → grupos (una compra o un movimiento suelto) → movimientos. */
  const dias = useMemo(() => agruparPorDia(visibles), [visibles])

  // Las flechas del mes saltan entre los meses con movimientos (y el actual, para poder volver).
  const mesesConMovs = useMemo(
    () => [...new Set([...movimientos.map((m) => claveMes(m.fecha)), hoy])],
    [movimientos, hoy],
  )

  // El renglón del buscador: cuántos, y tu parte de los gastos e ingresos por moneda.
  const resumen = useMemo(() => resumenBusqueda(visibles, filtros.periodo), [visibles, filtros.periodo])

  // Solo la última compra (y la que está en curso) se ven abiertas; el resto se pliega.
  // Con filtros se abren todas para ver qué coincidió. Tocar la cabecera invierte.
  const [invertidas, setInvertidas] = useState<Set<string>>(() => new Set())
  const ultima = dias.flatMap((d) => d.grupos).find((g) => g[0].tipo === 'gasto')
  const abierta = (clave: string) =>
    (clave === (ultima && claveCompra(ultima[0])) || clave === compraEnCurso || hayFiltrosMov(filtros)) !==
    invertidas.has(clave)
  const alternar = (clave: string) =>
    setInvertidas((prev) => {
      const n = new Set(prev)
      if (!n.delete(clave)) n.add(clave)
      return n
    })

  // Cada compra tiene su propio orden y su propia lupa (texto; ausente = lupa cerrada). Viven mientras la app está abierta.
  const [ordenes, setOrdenes] = useState<Record<string, OrdenLista>>({})
  const [lupas, setLupas] = useState<Record<string, string>>({})
  const setLupa = (clave: string, texto: string | null) =>
    setLupas((prev) => {
      const n = { ...prev }
      if (texto === null) delete n[clave]
      else n[clave] = texto
      return n
    })

  // Lo que compraron los demás en las listas de este mes (se carga aparte, con Firebase).
  const listaIds = useMemo(
    () =>
      [...new Set(movimientos.filter((m) => claveMes(m.fecha) === mes && m.listaItem).map((m) => m.listaItem!.listaId))].sort(),
    [movimientos, mes],
  )
  const [otros, setOtros] = useState<Otros>({ uid: null, items: {}, duenos: {}, corregidos: [] })
  // Lo que compraste y el dueño de la lista corrigió: se aplica a tu gasto (una vez por corrección).
  useEffect(() => {
    for (const it of otros.corregidos) {
      const m = movimientos.find((x) => x.listaItem?.itemId === it.id)
      if (m && it.corregidoEn && (m.listaItem?.corregidoEn ?? 0) < it.corregidoEn) void aplicarCorreccion(m, it, categorias)
    }
  }, [otros.corregidos, movimientos, categorias])
  const listaDeItem = useMemo(() => {
    const m = new Map<string, string>()
    for (const [listaId, its] of Object.entries(otros.items)) for (const it of its) m.set(it.id, listaId)
    return m
  }, [otros])

  /** Lo que otros compraron, repartido entre tus compras por la lista. */
  const ajenosPorCompra = useMemo(() => repartirAjenos(movimientos, otros.items), [movimientos, otros])

  /** Total, tu parte y cómo se pagó (o que está en curso). */
  function infoCompra(g: Movimiento[]) {
    const clave = claveCompra(g[0])
    const enCurso = clave === compraEnCurso
    const ajenos = ajenosPorCompra.get(clave) ?? []
    const { total, real, mia } = montosCompra(g, ajenos)
    // Con lo de otros miembros, el pie dice "Total" (el real) y aparte "Solo lo tuyo", sin nombres.
    const conOtros = ajenos.length > 0 ? 'Total' : null
    const p = g[0]
    const cuota = p.factura && p.factura.de > 1 ? `cuota ${p.factura.cuota} de ${p.factura.de}` : null
    const nro = p.nroFactura ? `Nº ${p.nroFactura}` : null
    const pago = enCurso
      ? 'En curso: tocá para pagar'
      : p.porPagar
        ? ['Por pagar', cuota, nro].filter(Boolean).join(', ')
        : [
          (metodoDe(p) ?? 'Sin método'),
          p.cuotas && `${p.cuotas.cantidad} cuotas`,
          // Con la tarjeta de quien pagó, el método ya lo dice ("Visa (Ana)").
          p.pagadorId && p.pagadorId !== yo?.id && metodos.find((x) => x.id === p.metodoPagoId)?.titularId !== p.pagadorId && `pagó ${nombre(p.pagadorId)}`,
          p.contraparteId && p.parte?.modo !== 'todo' && `con ${nombre(p.contraparteId)}`,
          cuota,
          nro,
        ]
          .filter(Boolean)
          .join(', ')
    return { clave, enCurso, ajenos, total, real, conOtros, mia, pago }
  }

  function compra(g: Movimiento[]) {
    const { clave, enCurso, ajenos, total, real, conOtros, mia, pago } = infoCompra(g)
    const abierto = abierta(clave)
    const renglones = renglonesDe(g, ajenos)
    const n = renglones.length
    // Plegada y de un solo ítem, se titula con lo que se compró (el lugar pasa al renglón chico).
    const unoPlegado = !abierto && n === 1 && g.length === 1
    const titulo = unoPlegado ? g[0].descripcion : g[0].lugar || (n === 1 ? g[0].descripcion : 'Compra')
    // Plegada: la categoría en chico, si toda la compra es de una sola.
    const cats = new Set(g.map((m) => m.categoriaId))
    const categoria = !abierto && cats.size === 1 ? categorias.find((c) => c.id === g[0].categoriaId)?.nombre : undefined
    // Lupa y orden solo tienen sentido abierta y con más de un ítem.
    const conAcciones = abierto && n > 1
    const lupa = lupas[clave]
    const secciones = conAcciones
      ? seccionesDe(renglones, lupa ?? '', ordenes[clave] ?? 'manual', datos.grupos, datos.gruposAprendidos)
      : [{ titulo: null, items: renglones }]
    return (
      <div key={clave} className={'compra' + (abierto ? '' : ' plegada') + (g[0].porPagar ? ' por-pagar' : '') + (vencida(g[0]) ? ' vencida' : '')}>
        <div className="compra-cab-fila">
          <button className="compra-cab" aria-expanded={abierto} onClick={() => alternar(clave)}>
            <span>
              {titulo}{' '}
              <small>
                {unoPlegado
                  ? [g[0].lugar, g[0].factura ? fmtVence(g[0]) : fmtHora(g[0].fecha)].filter(Boolean).join(', ')
                  : `${g[0].factura ? fmtVence(g[0]) : fmtHora(g.at(-1)!.fecha)}, ${n} ${n === 1 ? 'ítem' : 'ítems'}`}
                {categoria && `, ${categoria}`}
                {!abierto && `, ${pago}`}
              </small>
            </span>
            {!abierto && (
              <span className="compra-cab-der">
                <strong>{conOtros ? real : total}</strong>
              </span>
            )}
          </button>
          {conAcciones && (
            <span className="compra-acciones">
              <BotonLupa
                abierto={lupa !== undefined}
                filtrando={!!lupa}
                chico
                onClick={() => setLupa(clave, lupa === undefined ? '' : null)}
              />
              <BotonOrden
                chico
                orden={ordenes[clave] ?? 'manual'}
                onCambiar={(o) => setOrdenes((prev) => ({ ...prev, [clave]: o }))}
              />
            </span>
          )}
          {/* Siempre a la derecha: lupa y orden aparecen a su izquierda al desplegar. */}
          <button
            className="icono borde chico compra-plegar"
            aria-expanded={abierto}
            aria-label={abierto ? `Plegar ${titulo}` : `Desplegar ${titulo}`}
            onClick={() => alternar(clave)}
          >
            <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
              <path d="M3 6l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        {conAcciones && lupa !== undefined && (
          <input
            className="compra-buscar"
            autoFocus
            value={lupa}
            onChange={(e) => setLupa(clave, e.target.value)}
            placeholder={`Buscar en ${titulo}`}
            aria-label={`Buscar en ${titulo}`}
          />
        )}
        {abierto && (
          <>
            {secciones.length === 0 && <p className="vacio chico">Nada coincide en esta compra.</p>}
            {secciones.map((sec) => (
              <Fragment key={sec.titulo ?? ''}>
                {sec.titulo && (
                  <div className="lista-sub grupo-tit">
                    <span>{sec.titulo}</span>
                  </div>
                )}
                <ul className="lista">{sec.items.map((r) => (r.mov ? fila(r.mov) : filaAjena(r.ajeno!)))}</ul>
              </Fragment>
            ))}
            <button className={'compra-pie' + (enCurso ? ' en-curso' : '')} onClick={() => onPagar(clave)}>
              {conOtros ? (
                <>
                  <span className="compra-pie-fila">
                    <span>{conOtros}</span>
                    <strong>{real}</strong>
                  </span>
                  <span className="compra-pie-fila solo-tuyo">
                    <span>Solo lo tuyo</span>
                    <span>{total}</span>
                  </span>
                </>
              ) : (
                <span className="compra-pie-fila">
                  <span>Total</span>
                  <strong>{total}</strong>
                </span>
              )}
              <span className="compra-pie-fila">
                <small>{pago}</small>
                {mia && <small>tu parte {mia}</small>}
              </span>
            </button>
          </>
        )}
      </div>
    )
  }

  function detalle(m: Movimiento): string {
    const partes: string[] = []
    if (m.promo) partes.push(describirPromo(m.promo))
    if (m.cuotas) partes.push(`${m.cuotas.cantidad} cuotas`)
    if (m.tipo === 'gasto' && m.pagadorId && m.pagadorId !== yo?.id) partes.push(`pagó ${nombre(m.pagadorId)}`)
    if (m.tipo === 'cambio' && m.cambio) {
      // La cotización, contra el peso: "1 US$ = $ 1.450".
      const vendi = m.moneda !== 'ARS'
      const ext = vendi ? m.totalCent : m.cambio.totalCent
      const ars = vendi ? m.cambio.totalCent : m.totalCent
      partes.push(`1 ${simbolo(vendi ? m.moneda : m.cambio.moneda)} = ${fmt(Math.round((ars / ext) * 100))}`)
      if (m.lugar) partes.push(m.lugar)
    }
    if (m.tipo === 'pagoDeuda')
      partes.push(m.pagadorId === yo?.id ? `a ${nombre(m.contraparteId)}` : `de ${nombre(m.pagadorId)}`)
    // Lo corrigió el dueño de la lista (tus propios cambios no se marcan).
    if (m.historial && m.historial.editadoPor !== yo?.nombre) partes.push(`corrigió ${m.historial.editadoPor}`)
    if (m.comentario) partes.push(`“${m.comentario}”`)
    return partes.join(', ')
  }

  /** Lo que compró otro miembro: se ve y se busca, pero solo quien lo compró lo puede cambiar. */
  const filaAjena = (it: ItemLista) => {
    const listaId = listaDeItem.get(it.id)
    // El dueño de la lista puede corregir el nombre, la marca y la cantidad de lo que compraron los demás.
    const corrige = !!listaId && !!otros.uid && otros.duenos[listaId] === otros.uid
    const Fila = corrige ? 'button' : 'div'
    return (
    <li key={`otro-${it.id}`}>
      <Fila className="mov ajeno" {...(corrige ? { onClick: () => onCorregir(listaId!, it), 'aria-label': `Corregir ${it.nombre}` } : {})}>
        <span className="mov-texto">
          <NombreItem nombre={it.nombre} marca={it.marca} cantidad={textoCantidad(it.cantidad)} />
          <span className="mov-det">
            compró {it.compradoPor ?? 'otro'}
            {it.corregidoPor && `, corrigió ${it.corregidoPor}`}
          </span>
        </span>
        <span className="mov-monto">{it.montoCent !== null ? fmt(it.montoCent, it.moneda ?? 'ARS') : 'sin monto'}</span>
      </Fila>
    </li>
    )
  }

  const fila = (m: Movimiento) => (
    <li key={m.id}>
      <button
        className="mov"
        onClick={async () =>
          m.tipo === 'pagoDeuda'
            ? (await confirmar({ titulo: '¿Borrar este pago de deuda?', boton: 'Borrar', peligro: true })) && onBorrar(m)
            : onEditar(m)
        }
      >
        <span className="mov-texto">
          {m.tipo === 'pagoDeuda' ? (
            <span className="mov-desc">Pago de deuda</span>
          ) : (
            <NombreItem nombre={m.descripcion} marca={m.marca} cantidad={m.cantidad > 1 ? textoCantidad(m.cantidad) : ''} />
          )}
          {detalle(m) && <span className="mov-det">{detalle(m)}</span>}
          {!!m.etiquetas?.length && (
            <span className="mov-etiquetas">
              {m.etiquetas.map((e) => (
                <span key={e} className="etiqueta chica">
                  {e}
                </span>
              ))}
            </span>
          )}
        </span>
        <span className={'mov-monto ' + m.tipo}>
          {m.tipo === 'ingreso' ? '+' : m.tipo === 'gasto' ? '−' : ''}
          {fmt(m.totalCent, m.moneda)}
          {m.cambio && <small>→ {fmt(m.cambio.totalCent, m.cambio.moneda)}</small>}
          {m.tipo === 'gasto' && m.miParteCent !== undefined && m.miParteCent !== m.totalCent && (
            <small>tu parte {fmt(m.miParteCent, m.moneda)}</small>
          )}
        </span>
      </button>
    </li>
  )

  // Las categorías del filtro. Hay nombres repetidos entre gastos e ingresos ("Otros"): si se ven los dos, el chip dice cuál es.
  const catsVisibles = categorias.filter((c) => !filtros.tipo || c.tipo === filtros.tipo)
  const nombreCat = (c: (typeof categorias)[number]) =>
    catsVisibles.some((o) => o.id !== c.id && normalizar(o.nombre) === normalizar(c.nombre))
      ? `${c.nombre} (${c.tipo === 'gasto' ? 'gastos' : 'ingresos'})`
      : c.nombre
  const catActiva = categorias.find((c) => c.id === filtros.categoriaId)

  return (
    <section className="pantalla">
      <SelectorMes mes={mes} setMes={setMes} extra={acciones} meses={mesesConMovs} />
      {firebaseConfig && listaIds.length > 0 && (
        <Suspense fallback={null}>
          <CompradosDeOtros listaIds={listaIds} onCambio={setOtros} />
        </Suspense>
      )}
      {panel}
      {datos.etiquetaFija && (
        <div className="etiqueta-fija">
          <IconoPin />
          <span>
            <strong>{datos.etiquetaFija}</strong> se pone en cada gasto nuevo
          </span>
          <button className="icono chico-icono" aria-label={`Dejar de fijar ${datos.etiquetaFija}`} onClick={() => setAjuste(CLAVE_FIJA, null)}>
            ✕
          </button>
        </div>
      )}
      <Buscador
        abierto={buscando}
        texto={filtros.texto}
        setTexto={(texto) => setFiltros({ ...filtros, texto })}
        placeholder="Buscar"
        extra={
          <div className="segmentos periodo" role="group" aria-label="Buscar en">
            {PERIODOS.map((p) => (
              <button
                type="button"
                key={p.id}
                aria-pressed={filtros.periodo === p.id}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => setFiltros({ ...filtros, periodo: p.id })}
              >
                {p.etiqueta}
              </button>
            ))}
          </div>
        }
        opciones={[
          ...(filtros.tipo
            ? []
            : [
                { etiqueta: 'Gastos', onElegir: () => setFiltros({ ...filtros, tipo: 'gasto' }) },
                { etiqueta: 'Ingresos', onElegir: () => setFiltros({ ...filtros, tipo: 'ingreso' }) },
              ]),
          ...(filtros.pagoOtro ? [] : [{ etiqueta: 'Pagó otro', onElegir: () => setFiltros({ ...filtros, pagoOtro: true }) }]),
          ...(filtros.etiqueta ? [] : datos.etiquetas.map((e) => ({ etiqueta: `#${e}`, onElegir: () => setFiltros({ ...filtros, etiqueta: e }) }))),
          ...(filtros.categoriaId
            ? []
            : catsVisibles.map((c) => ({ etiqueta: nombreCat(c), onElegir: () => setFiltros({ ...filtros, categoriaId: c.id }) }))),
        ]}
        activos={[
          ...(filtros.tipo
            ? [{ etiqueta: filtros.tipo === 'gasto' ? 'Gastos' : 'Ingresos', onQuitar: () => setFiltros({ ...filtros, tipo: null }) }]
            : []),
          ...(filtros.pagoOtro ? [{ etiqueta: 'Pagó otro', onQuitar: () => setFiltros({ ...filtros, pagoOtro: false }) }] : []),
          ...(filtros.etiqueta ? [{ etiqueta: `#${filtros.etiqueta}`, onQuitar: () => setFiltros({ ...filtros, etiqueta: null }) }] : []),
          ...(filtros.categoriaId
            ? [
                {
                  etiqueta: catActiva ? nombreCat(catActiva) : 'Categoría',
                  onQuitar: () => setFiltros({ ...filtros, categoriaId: null }),
                },
              ]
            : []),
        ]}
        resumen={resumen}
        onLimpiar={() => setFiltros(SIN_FILTROS_MOV)}
      />
      {dias.length === 0 && (
        <p className="vacio">{hayFiltrosMov(filtros)
            ? `Nada coincide con los filtros ${PERIODOS.find((p) => p.id === filtros.periodo)?.texto ?? ''}.`
            : 'No hay movimientos este mes.'}</p>
      )}
      {dias.map((d) => (
        <div key={d.dia} className="dia">
          <h3>{fmtDia(d.grupos[0][0].fecha)}</h3>
          {d.grupos.map((g) =>
            g[0].tipo === 'gasto' ? (
              compra(g)
            ) : (
              <ul key={g[0].id} className="lista">
                {fila(g[0])}
              </ul>
            ),
          )}
        </div>
      ))}
    </section>
  )
}
