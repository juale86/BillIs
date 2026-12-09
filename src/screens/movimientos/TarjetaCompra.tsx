import { Fragment, type ReactNode } from 'react'
import { BotonOrden } from '../../components/BotonOrden'
import { BotonLupa } from '../../components/Buscador'
import type { Movimiento } from '../../db/types'
import type { Datos } from '../../lib/datos'
import { fmtFecha, fmtHora } from '../../lib/fecha'
import type { ItemLista } from '../../lib/listas'
import { montosCompra, renglonesDe, seccionesDe, type Renglon } from '../../lib/listadoMovs'
import { nombreMetodo } from '../../lib/metodos'
import type { OrdenLista } from '../../lib/orden'

interface Props {
  /** Los gastos de la compra, del más nuevo al más viejo. */
  g: Movimiento[]
  /** Lo que compraron otros miembros con la misma lista. */
  ajenos: ItemLista[]
  datos: Datos
  enCurso: boolean
  abierto: boolean
  onAlternar: () => void
  onPagar: () => void
  /** Texto de la lupa; undefined = lupa cerrada. */
  lupa: string | undefined
  setLupa: (texto: string | null) => void
  orden: OrdenLista
  setOrden: (o: OrdenLista) => void
  /** Dibuja un renglón (un gasto tuyo o lo de otro). */
  fila: (r: Renglon) => ReactNode
}

/** Una factura vencida: antes de hoy y sin pagar. */
const vencida = (m: Movimiento) => !!m.porPagar && m.fecha < new Date().setHours(0, 0, 0, 0)
/** "vence 16/11" o, si ya pasó sin pagar, "venció 10/11". */
const fmtVence = (m: Movimiento) => (vencida(m) ? 'venció ' : 'vence ') + fmtFecha(m.fecha)

/** Cómo se pagó la compra, o que está en curso o por pagar. */
function textoPago(p: Movimiento, enCurso: boolean, { personas, metodos, yo }: Datos): string {
  const nombre = (id?: string) => personas.find((x) => x.id === id)?.nombre ?? ''
  const metodo = metodos.find((x) => x.id === p.metodoPagoId)
  const cuota = p.factura && p.factura.de > 1 ? `cuota ${p.factura.cuota} de ${p.factura.de}` : null
  const nro = p.nroFactura ? `Nº ${p.nroFactura}` : null
  if (enCurso) return 'En curso: tocá para pagar'
  if (p.porPagar) return ['Por pagar', cuota, nro].filter(Boolean).join(', ')
  return [
    // Con el titular si la tarjeta es de otra persona ("Visa (Ana)").
    metodo ? nombreMetodo(metodo, personas, yo?.id) : 'Sin método',
    p.cuotas && `${p.cuotas.cantidad} cuotas`,
    // Con la tarjeta de quien pagó, el método ya lo dice.
    p.pagadorId && p.pagadorId !== yo?.id && metodo?.titularId !== p.pagadorId && `pagó ${nombre(p.pagadorId)}`,
    p.contraparteId && p.parte?.modo !== 'todo' && `con ${nombre(p.contraparteId)}`,
    cuota,
    nro,
  ]
    .filter(Boolean)
    .join(', ')
}

/** Una compra: cabecera plegable, sus renglones (con lupa y orden) y el pie con el total, que abre Pagar. */
export function TarjetaCompra({ g, ajenos, datos, enCurso, abierto, onAlternar, onPagar, lupa, setLupa, orden, setOrden, fila }: Props) {
  const p = g[0]
  const { total, real, mia } = montosCompra(g, ajenos)
  // Con lo de otros miembros, el pie dice "Total" (el real) y aparte "Solo lo tuyo", sin nombres.
  const conOtros = ajenos.length > 0
  const pago = textoPago(p, enCurso, datos)
  const renglones = renglonesDe(g, ajenos)
  const n = renglones.length
  // Plegada y de un solo ítem, se titula con lo que se compró (el lugar pasa al renglón chico).
  const unoPlegado = !abierto && n === 1 && g.length === 1
  const titulo = unoPlegado ? p.descripcion : p.lugar || (n === 1 ? p.descripcion : 'Compra')
  // Plegada: la categoría en chico, si toda la compra es de una sola.
  const cats = new Set(g.map((m) => m.categoriaId))
  const categoria = !abierto && cats.size === 1 ? datos.categorias.find((c) => c.id === p.categoriaId)?.nombre : undefined
  // Lupa y orden solo tienen sentido abierta y con más de un ítem.
  const conAcciones = abierto && n > 1
  const secciones = conAcciones
    ? seccionesDe(renglones, lupa ?? '', orden, datos.grupos, datos.gruposAprendidos)
    : [{ titulo: null, items: renglones }]
  return (
    <div className={'compra' + (abierto ? '' : ' plegada') + (p.porPagar ? ' por-pagar' : '') + (vencida(p) ? ' vencida' : '')}>
      <div className="compra-cab-fila">
        <button className="compra-cab" aria-expanded={abierto} onClick={onAlternar}>
          <span>
            {titulo}{' '}
            <small>
              {unoPlegado
                ? [p.lugar, p.factura ? fmtVence(p) : fmtHora(p.fecha)].filter(Boolean).join(', ')
                : `${p.factura ? fmtVence(p) : fmtHora(g.at(-1)!.fecha)}, ${n} ${n === 1 ? 'ítem' : 'ítems'}`}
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
            <BotonLupa abierto={lupa !== undefined} filtrando={!!lupa} chico onClick={() => setLupa(lupa === undefined ? '' : null)} />
            <BotonOrden chico orden={orden} onCambiar={setOrden} />
          </span>
        )}
        {/* Siempre a la derecha: lupa y orden aparecen a su izquierda al desplegar. */}
        <button
          className="icono borde chico compra-plegar"
          aria-expanded={abierto}
          aria-label={abierto ? `Plegar ${titulo}` : `Desplegar ${titulo}`}
          onClick={onAlternar}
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
          onChange={(e) => setLupa(e.target.value)}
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
              <ul className="lista">
                {sec.items.map((r) => (
                  <Fragment key={r.id}>{fila(r)}</Fragment>
                ))}
              </ul>
            </Fragment>
          ))}
          <button className={'compra-pie' + (enCurso ? ' en-curso' : '')} onClick={onPagar}>
            {conOtros ? (
              <>
                <span className="compra-pie-fila">
                  <span>Total</span>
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
