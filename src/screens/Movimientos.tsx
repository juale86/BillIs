import { lazy, Suspense, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Otros } from '../components/CompradosDeOtros'
import { Buscador } from '../components/Buscador'
import { normalizar, setAjuste } from '../db/db'
import type { Movimiento } from '../db/types'
import { claveCompra, claveMes } from '../lib/calculos'
import type { Datos } from '../lib/datos'
import { CLAVE_FIJA } from '../lib/etiquetas'
import { IconoPin } from '../components/IconoPin'
import { hayFiltrosMov, PERIODOS, SIN_FILTROS_MOV, type FiltrosMov } from '../lib/filtrosMov'
import { agruparPorDia, movsVisibles, repartirAjenos, resumenBusqueda } from '../lib/listadoMovs'
import type { OrdenLista } from '../lib/orden'
import { firebaseConfig } from '../lib/firebase-config'
import type { ItemLista } from '../lib/listas'
import { aplicarCorreccion } from '../lib/historial'
import { SelectorMes } from './SelectorMes'
import { FilaAjena, FilaMov } from './movimientos/Filas'
import { TarjetaCompra } from './movimientos/TarjetaCompra'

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
export function Movimientos(props: Props) {
  const { datos, mes, setMes, onEditar, onBorrar, onPagar, compraEnCurso, buscando, acciones, panel, filtros, setFiltros, onCorregir } =
    props
  const { movimientos, categorias, yo } = datos
  // El mes actual, calculado una vez al abrir (no en cada render).
  const [hoy] = useState(() => claveMes(Date.now()))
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

  const fila = (m: Movimiento) => <FilaMov key={m.id} m={m} datos={datos} onEditar={onEditar} onBorrar={onBorrar} />
  /** Lo de otro miembro; el dueño de la lista lo puede corregir. */
  const filaAjena = (it: ItemLista) => {
    const listaId = listaDeItem.get(it.id)
    const corrige = !!listaId && !!otros.uid && otros.duenos[listaId] === otros.uid
    return <FilaAjena it={it} onCorregir={corrige ? () => onCorregir(listaId, it) : undefined} />
  }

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
          {d.grupos.map((g) => {
            if (g[0].tipo !== 'gasto') return <ul key={g[0].id} className="lista">{fila(g[0])}</ul>
            const clave = claveCompra(g[0])
            return (
              <TarjetaCompra
                key={clave}
                g={g}
                ajenos={ajenosPorCompra.get(clave) ?? []}
                datos={datos}
                enCurso={clave === compraEnCurso}
                abierto={abierta(clave)}
                onAlternar={() => alternar(clave)}
                onPagar={() => onPagar(clave)}
                lupa={lupas[clave]}
                setLupa={(t) => setLupa(clave, t)}
                orden={ordenes[clave] ?? 'manual'}
                setOrden={(o) => setOrdenes((prev) => ({ ...prev, [clave]: o }))}
                fila={(r) => (r.mov ? fila(r.mov) : filaAjena(r.ajeno!))}
              />
            )
          })}
        </div>
      ))}
    </section>
  )
}
