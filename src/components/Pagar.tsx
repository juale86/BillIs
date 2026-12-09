import { useRef, useState } from 'react'
import { pedirTexto } from '../lib/dialogos'
import { db, normalizar, personaPorNombre } from '../db/db'
import type { Id, ModoParte, Moneda, Movimiento, Parte } from '../db/types'
import type { Datos } from '../lib/datos'
import { conMiles, fmt, montoAInput } from '../lib/money'
import { conInteres, contadoDe, contadoTotal, financiadoDe, type Interes } from '../lib/cuotas'
import { CamposInteres } from './CamposInteres'
import { ahora } from '../lib/fecha'
import { miParte } from '../lib/promo'
import { cerrarSesion, guardarPagador, ultimoPagador } from '../lib/sesion'
import { BotonCerrar } from './BotonCerrar'
import { Chips } from './Chips'
import { HojaMetodo } from './HojaMetodo'
import { MetodoCuotas } from './MetodoCuotas'
import { aceptaCuotas, nombreMetodo, titularOtro } from '../lib/metodos'

/** Sin repetidos (sin distinguir mayúsculas ni acentos), conservando el primero. */
function unicos(nombres: string[]): string[] {
  const vistos = new Set<string>()
  return nombres.filter((n) => {
    const k = normalizar(n)
    if (!k || vistos.has(k)) return false
    vistos.add(k)
    return true
  })
}

/** Total por moneda de los gastos de una compra. */
export function totalCompra(gastos: Movimiento[]): [Moneda, number][] {
  const t = new Map<Moneda, number>()
  for (const g of gastos) t.set(g.moneda, (t.get(g.moneda) ?? 0) + g.totalCent)
  return [...t.entries()]
}

export const textoTotal = (t: [Moneda, number][]) => t.map(([m, c]) => fmt(c, m)).join(' + ')

interface Props {
  datos: Datos
  lugar?: string
  /** true: es la compra en curso (al confirmar se cierra). false: se corrige el pago de una compra ya cerrada. */
  enCurso: boolean
  gastos: Movimiento[]
  onCerrar: () => void
  onPagado: (texto: string) => void
}

/** Valor del select que pide el nombre de alguien nuevo. */
const OTRA = '\u0000otra'

/** Caja: resumen de la compra en curso; método de pago, cuotas, pagador y tu parte se eligen una vez y se cierra la compra. */
export function Pagar({ datos, lugar, enCurso, gastos, onCerrar, onPagado }: Props) {
  const [metodoId, setMetodoId] = useState<Id | ''>(() => gastos.find((g) => g.metodoPagoId)?.metodoPagoId ?? '')
  const [ocupado, setOcupado] = useState(false)
  const [nuevoMetodo, setNuevoMetodo] = useState(false)
  // Las cuotas, en cualquier moneda, solo con tarjeta de crédito
  // (o si la compra ya las tenía sin método, como las cargadas antes de 1.27).
  const [cuotas, setCuotas] = useState(() => String(gastos.find((g) => g.cuotas)?.cuotas?.cantidad ?? 1))
  const [teniaCuotas] = useState(() => gastos.some((g) => g.cuotas))
  const metodo = datos.metodos.find((m) => m.id === metodoId)
  const conCuotas = gastos.length > 0 && (aceptaCuotas(metodo) || (!metodoId && teniaCuotas))
  const n = conCuotas ? Math.max(1, Math.round(Number(cuotas) || 1)) : 1
  const nombreDeMetodo = (m: (typeof datos.metodos)[number]) => nombreMetodo(m, datos.personas, datos.yo?.id)
  // Interés: se escribe el total financiado o el valor de la cuota (solo si la compra es de una moneda).
  // Al corregir un pago con interés arranca con el total financiado que tenía.
  const unaMoneda = new Set(gastos.map((g) => g.moneda)).size === 1
  const [interes, setInteres] = useState<Interes>(() => ({
    campo: 'total',
    texto: gastos.some((g) => g.cuotas?.precioContadoCent) ? conMiles(montoAInput(gastos.reduce((t, g) => t + g.totalCent, 0))) : '',
  }))
  const financiado = n > 1 && unaMoneda ? financiadoDe(interes, n) : null
  const nuevos = conInteres(gastos, n, financiado)
  // El ticket (sin interés) y lo que se paga (con interés, si hay).
  const total = textoTotal(totalCompra(gastos.map((g) => ({ ...g, totalCent: contadoDe(g) }))))
  const porMoneda = totalCompra(gastos.map((g, i) => ({ ...g, totalCent: nuevos[i].totalCent })))
  const pagado = textoTotal(porMoneda)
  const nombreYo = datos.yo?.nombre ?? 'Yo'
  // Una factura por pagar se paga como una compra en curso: el botón confirma y deja de estar por pagar.
  const porPagar = gastos.some((g) => g.porPagar)
  const pagando = enCurso || porPagar
  // Para "Compartido con": las personas ya cargadas y con quienes compartís la lista.
  const otras = unicos([...datos.personas.filter((p) => !p.esYo).map((p) => p.nombre), ...datos.miembrosLista]).filter(
    (nombre) => normalizar(nombre) !== normalizar(nombreYo),
  )
  // Arranca con lo que ya tiene la compra (al corregir un pago) o con el último pagador (al pagar).
  const primero = gastos[0]
  const nombreDe = (id?: Id) => datos.personas.find((x) => x.id === id)?.nombre
  const [pagador, setPagador] = useState(() =>
    enCurso ? (ultimoPagador() ?? nombreYo) : (nombreDe(primero?.pagadorId) ?? nombreYo),
  )
  const [parteModo, setParteModo] = useState<ModoParte>(() => (enCurso ? 'todo' : (primero?.parte?.modo ?? 'todo')))
  const [partePct, setPartePct] = useState(() => String(primero?.parte?.pct ?? 50))
  const [contraparte, setContraparte] = useState(() => (enCurso ? '' : (nombreDe(primero?.contraparteId) ?? '')))
  const [error, setError] = useState('')
  const pagadorEsYo = normalizar(pagador.trim() || nombreYo) === normalizar(nombreYo)
  // Con la tarjeta de otra persona, esa persona pagó; al cambiar de método se vuelve a vos.
  const pagadorPorTarjeta = useRef<string | null>(null)
  function elegirMetodo(id: Id | '') {
    setMetodoId(id)
    const titular = titularOtro(datos.metodos.find((m) => m.id === id), datos.personas, datos.yo?.id)
    if (titular) {
      setPagador(titular.nombre)
      pagadorPorTarjeta.current = titular.nombre
    } else if (pagadorPorTarjeta.current && pagador === pagadorPorTarjeta.current) {
      setPagador(nombreYo)
      pagadorPorTarjeta.current = null
    }
  }
  // Pagador: vos, las personas ya cargadas, quienes comparten la lista (y el que ya tenía la compra).
  const pagadores = unicos([nombreYo, ...otras, pagador])
  const parte: Parte =
    parteModo === 'pct' ? { modo: 'pct', pct: Math.min(100, Math.max(0, Number(partePct) || 0)) } : { modo: parteModo }
  // Lo que te toca y lo que le toca al otro, por moneda.
  const mio = porMoneda.map(([m, c]) => [m, miParte(c, parte)] as [Moneda, number])
  const delOtro = porMoneda.map(([m, c], i) => [m, c - mio[i][1]] as [Moneda, number])
  const conMonto = (t: [Moneda, number][]) => textoTotal(t.filter(([, c]) => c > 0))

  async function confirmar() {
    const compartido = pagadorEsYo && parteModo !== 'todo'
    if (compartido && !contraparte.trim()) return setError('¿Con quién compartiste la compra?')
    setOcupado(true)
    const t = ahora()
    const nombrePagador = pagador.trim() || nombreYo
    const esYo = pagadorEsYo
    const p = esYo && datos.yo ? datos.yo : await personaPorNombre(nombrePagador)
    const otro = compartido ? (await personaPorNombre(contraparte)).id : undefined
    guardarPagador(nombrePagador)
    await db.movimientos.bulkUpdate(
      gastos.map((g, i) => ({
        key: g.id,
        changes: {
          metodoPagoId: metodoId || undefined,
          pagadorId: p.id,
          // "Compartido con" solo tiene sentido si pagaste vos.
          contraparteId: otro,
          parte,
          totalCent: nuevos[i].totalCent,
          miParteCent: miParte(nuevos[i].totalCent, parte),
          modificadoEn: t,
          porPagar: undefined,
          // Cada producto en las mismas cuotas, con su parte del interés.
          cuotas: nuevos[i].cuotas,
        },
      })),
    )
    if (enCurso) cerrarSesion()
    const con = metodo ? ` con ${metodo.nombre}` : ''
    if (porPagar) return onPagado(`Factura pagada: ${pagado}${con}${n > 1 ? ` en ${n} cuotas` : ''}`)
    if (!enCurso) return onPagado('Pago actualizado')
    onPagado(`${esYo ? 'Pagado' : `Pagó ${nombrePagador}`} ${pagado}${con}${n > 1 ? ` en ${n} cuotas` : ''}`)
  }

  return (
    <>
      <div className="hoja-fondo" onClick={onCerrar}>
        <div className="hoja" role="dialog" aria-label="Pagar compra" onClick={(e) => e.stopPropagation()}>
          <div className="menu-seccion">
            <div className="hoja-cab">
              <h3>
                {pagando ? 'Pagar' : 'Pago'}
                {lugar ? ` en ${lugar}` : ''}
              </h3>
              <BotonCerrar onClick={onCerrar} />
            </div>
            <ul className="lista">
              {gastos.map((g) => (
                <li key={g.id} className="item-ajuste">
                  <span>
                    {g.descripcion}
                    {g.cantidad > 1 && <small> ×{g.cantidad}</small>}
                  </span>
                  <span className="mov-monto">{fmt(contadoDe(g), g.moneda)}</span>
                </li>
              ))}
            </ul>
            <p className="total-pagar">
              Total <strong>{total}</strong>
            </p>
            <div className="fila">
              <MetodoCuotas
                etiqueta="Método de pago"
                vacio="Sin especificar"
                metodos={datos.metodos}
                nombre={nombreDeMetodo}
                metodoId={metodoId}
                onMetodo={elegirMetodo}
                onNuevoMetodo={() => setNuevoMetodo(true)}
                cuotas={conCuotas ? cuotas : undefined}
                onCuotas={setCuotas}
              />
            </div>
            {n > 1 && unaMoneda && (
              <CamposInteres n={n} moneda={gastos[0].moneda} contadoCent={contadoTotal(gastos)} valor={interes} onCambio={setInteres} />
            )}
            {n > 1 && !unaMoneda && (
              <p className="calculo">
                {n} cuotas de {textoTotal(porMoneda.map(([m, c]) => [m, Math.round(c / n)]))}
              </p>
            )}
            <label className="campo">
              <span>Pagador</span>
              <select
                value={pagador}
                onChange={async (e) => {
                  if (e.target.value !== OTRA) return setPagador(e.target.value)
                  const nombre = await pedirTexto({ titulo: '¿Quién pagó?', boton: 'Listo' })
                  if (nombre) setPagador(nombre)
                }}
              >
                {pagadores.map((nombre) => (
                  <option key={nombre} value={nombre}>
                    {normalizar(nombre) === normalizar(nombreYo) ? `${nombre} (vos)` : nombre}
                  </option>
                ))}
                <option value={OTRA}>Otra persona…</option>
              </select>
            </label>
            <div className="campo">
              <span>Mi parte</span>
              <div className="segmentos">
                {(['todo', 'mitad', 'nada', 'pct'] as ModoParte[]).map((m) => (
                  <button type="button" key={m} aria-pressed={parteModo === m} onClick={() => setParteModo(m)}>
                    {{ todo: 'Todo', mitad: 'Mitad', nada: 'Nada', pct: '%' }[m]}
                  </button>
                ))}
              </div>
              {parteModo === 'pct' && (
                <input
                  className="chico"
                  value={partePct}
                  inputMode="numeric"
                  aria-label="Porcentaje que te toca"
                  onChange={(e) => setPartePct(e.target.value)}
                />
              )}
            </div>
            {pagadorEsYo && parteModo !== 'todo' && (
              <label className="campo">
                <span>Compartido con *</span>
                <input
                  value={contraparte}
                  autoComplete="off"
                  onChange={(e) => {
                    setContraparte(e.target.value)
                    setError('')
                  }}
                />
                <Chips
                  opciones={otras}
                  activo={contraparte}
                  onElegir={(c) => {
                    setContraparte(c)
                    setError('')
                  }}
                />
              </label>
            )}
            {(parteModo !== 'todo' || !pagadorEsYo) && (
              <p className="calculo">
                {pagadorEsYo
                  ? `${contraparte || 'La otra persona'} te debe ${conMonto(delOtro)}`
                  : mio.some(([, c]) => c > 0)
                    ? `Le debés ${conMonto(mio)} a ${pagador}`
                    : 'Solo registro: no debés nada'}
              </p>
            )}
            {error && <p className="error">{error}</p>}
          </div>
          <div className="acciones">
            <button type="button" className="primario" disabled={ocupado} onClick={confirmar}>
              {pagando ? 'Confirmar pago' : 'Guardar cambios'}
            </button>
          </div>
        </div>
      </div>
      {nuevoMetodo && <HojaMetodo datos={datos} onCerrar={() => setNuevoMetodo(false)} onGuardado={setMetodoId} />}
    </>
  )
}
