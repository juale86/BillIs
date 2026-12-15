import { lazy, Suspense, useCallback, useEffect, useState } from 'react'
import { Avisos } from './app/Avisos'
import { Bienvenida } from './app/Bienvenida'
import { Inicio } from './app/Inicio'
import { Pestanas, type Pestana } from './app/Pestanas'
import { useAlertas } from './app/useAlertas'
import { BotonLupa } from './components/Buscador'
import { Calculadora } from './components/Calculadora'
import { FormMovimiento, type PropsForm } from './components/FormMovimiento'
import { HojaCambio } from './components/HojaCambio'
import { Pagar, textoTotal, totalCompra } from './components/Pagar'
import { db, sumarBilleteras } from './db/db'
import type { Movimiento } from './db/types'
import { avisar } from './lib/avisos'
import { claveCompra, claveMes } from './lib/calculos'
import { useDatos } from './lib/datos'
import { hayFiltrosMov, SIN_FILTROS_MOV, type FiltrosMov } from './lib/filtrosMov'
import { cerrarListaPagada, compradoSinGasto, correccionDe, itemAPendiente, prefillDeItem, sincronizarItem } from './lib/gastoLista'
import { SIN_FILTROS_LISTA, type FiltrosLista, type ItemLista } from './lib/listas'
import { leerInicio, type Inicio as OpcionInicio } from './lib/inicio'
import { pedirPersistencia } from './lib/respaldo'
import { sesionAbierta } from './lib/sesion'
import { Ajustes } from './screens/Ajustes'
import { Movimientos } from './screens/Movimientos'
import { Resumen } from './screens/Resumen'
import { todasMonedas } from './lib/monedas'

// Firebase pesa: las listas y las tareas se cargan recién cuando se abren.
const Lista = lazy(() => import('./screens/Lista'))
const Tareas = lazy(() => import('./screens/Tareas'))

interface Form {
  tipo: 'gasto' | 'ingreso'
  editando?: Movimiento
  prefill?: PropsForm['prefill']
  contexto?: 'lista'
  /** El dueño de una lista corrige lo que compró otro miembro. */
  correccion?: { listaId: string; item: ItemLista }
}

const invitacionUrl = () => new URLSearchParams(location.search).get('lista')
const invitacionTareasUrl = () => new URLSearchParams(location.search).get('tareas')

/**
 * Cómo arranca la app. ?lista= / ?tareas= abren la invitación; el acceso directo ?nuevo=ingreso abre en ingreso.
 * Si no, lo elegido en "Al abrir la app" (nuevo movimiento, calculadora, tareas o estadísticas) o, sin elegir,
 * los botones de inicio.
 */
function arranque(): { form: Form | null; pestana: Pestana; calculadora: boolean; botones: boolean } {
  const base = { form: null, pestana: 'movimientos' as Pestana, calculadora: false, botones: false }
  if (invitacionUrl()) return { ...base, pestana: 'lista' }
  if (invitacionTareasUrl()) return { ...base, pestana: 'tareas' }
  const nuevo = new URLSearchParams(location.search).get('nuevo')
  if (nuevo) return { ...base, form: { tipo: nuevo === 'ingreso' ? 'ingreso' : 'gasto' } }
  return { ...base, ...abrirEn(leerInicio()) }
}

/** Lo que abre cada botón de inicio (sin elegir: los botones). */
function abrirEn(op: OpcionInicio | null): { form?: Form; pestana?: Pestana; calculadora?: boolean; botones?: boolean } {
  if (op === 'movimiento') return { form: { tipo: 'gasto' } }
  if (op === 'calculadora') return { calculadora: true }
  if (op === 'tareas') return { pestana: 'tareas' }
  if (op === 'estadisticas') return { pestana: 'resumen' }
  return { botones: true }
}

export default function App() {
  const datos = useDatos()
  const [inicial] = useState(arranque)
  const [form, setForm] = useState<Form | null>(inicial.form)
  const [pestana, setPestana] = useState<Pestana>(inicial.pestana)
  // Los botones de inicio, mientras no se toque uno.
  const [botones, setBotones] = useState(inicial.botones)
  const [invitacion, setInvitacionState] = useState(invitacionUrl)
  const [invitacionTareas, setInvitacionTareasState] = useState(invitacionTareasUrl)
  const [mes, setMes] = useState(() => claveMes(Date.now()))
  // Compra cuyo pago se está viendo (clave de compra), o null.
  const [pagando, setPagando] = useState<string | null>(null)
  // Cambio de moneda abierto: uno nuevo o el que se corrige.
  const [cambio, setCambio] = useState<Movimiento | 'nuevo' | null>(null)
  const [calculadora, setCalculadora] = useState(inicial.calculadora)
  const [, setVersionSesion] = useState(0)
  // Búsquedas: los filtros siguen aplicados aunque se cierre la lupa (testigo).
  const [buscandoMov, setBuscandoMov] = useState(false)
  const [filtrosMov, setFiltrosMov] = useState<FiltrosMov>(SIN_FILTROS_MOV)
  const [filtrosLista, setFiltrosLista] = useState<FiltrosLista>(SIN_FILTROS_LISTA)
  const alertas = useAlertas({ datos, onPagar: setPagando, onIrARespaldo: () => setPestana('ajustes') })

  useEffect(() => {
    pedirPersistencia()
    sumarBilleteras().catch(() => {})
  }, [])

  const setInvitacion = useCallback((id: string | null) => {
    setInvitacionState(id)
    if (!id) history.replaceState(null, '', location.pathname)
  }, [])
  const setInvitacionTareas = useCallback((id: string | null) => {
    setInvitacionTareasState(id)
    if (!id) history.replaceState(null, '', location.pathname)
  }, [])

  const yo = datos?.yo?.nombre ?? 'Yo'
  const sincronizar = (m: Movimiento) => datos && sincronizarItem(m, datos.categorias, yo)

  /** El dueño de la lista abre lo que compró otro miembro en el formulario de gasto, para corregirlo. */
  const corregir = (listaId: string, item: ItemLista) => setForm({ tipo: 'gasto', correccion: { listaId, item } })

  async function borrar(m: Movimiento) {
    const ahora = Date.now()
    await db.movimientos.update(m.id, { borradoEn: ahora, modificadoEn: ahora })
    setForm(null)
    itemAPendiente(m)
    avisar('Movimiento borrado', () => {
      db.movimientos.update(m.id, { borradoEn: null, modificadoEn: Date.now() })
      sincronizar(m)
    })
  }

  function comprarDesdeLista(listaId: string, item: ItemLista) {
    // Al volver a la lista, el campo de búsqueda arranca vacío.
    setFiltrosLista((f) => ({ ...f, texto: '' }))
    setForm({ tipo: 'gasto', contexto: 'lista', prefill: prefillDeItem(listaId, item) })
  }

  if (!datos) return null
  if (!datos.yo) return <Bienvenida />
  if (botones)
    return (
      <div className="app">
        <Inicio
          onAbrir={(op) => {
            const a = abrirEn(op)
            if (a.form) setForm(a.form)
            if (a.pestana) setPestana(a.pestana)
            if (a.calculadora) setCalculadora(true)
            setBotones(false)
          }}
        />
      </div>
    )

  // Compra en curso (gastos con lugar todavía sin pagar).
  const sesion = sesionAbierta()
  const gastosDe = (clave: string) => datos.movimientos.filter((m) => m.tipo === 'gasto' && claveCompra(m) === clave)
  const gastosCompra = sesion ? gastosDe(sesion.compraId) : []
  const compraEnCurso = sesion && gastosCompra.length > 0 ? sesion.compraId : null
  const gastosPagando = pagando ? gastosDe(pagando) : []
  // La lista tiene su propio campo de búsqueda siempre visible; la lupa es solo de Movimientos.
  const lupa =
    pestana === 'movimientos'
      ? { abierto: buscandoMov, filtrando: hayFiltrosMov(filtrosMov), onClick: () => setBuscandoMov(!buscandoMov) }
      : null

  return (
    <div className="app">
      {form ? (
        <FormMovimiento
          key={form.editando?.id ?? form.correccion?.item.id ?? form.prefill?.listaItem?.itemId ?? form.tipo}
          datos={datos}
          tipoInicial={form.tipo}
          editando={form.editando}
          prefill={form.prefill}
          contexto={form.contexto}
          correccion={form.correccion && correccionDe(form.correccion.listaId, form.correccion.item, yo)}
          onCerrar={() => {
            setForm(null)
            if (!invitacion) history.replaceState(null, '', location.pathname)
          }}
          onBorrar={borrar}
          onGuardadoMov={sincronizar}
          mes={mes}
          setMes={setMes}
          onPagar={setPagando}
          onCambio={() => {
            setForm(null)
            setCambio('nuevo')
          }}
          onSinGasto={() => {
            const li = form.prefill?.listaItem
            setForm(null)
            if (li) compradoSinGasto(li, yo)
          }}
        />
      ) : (
        <>
          <main>
            {pestana === 'movimientos' && (
              <Movimientos
                datos={datos}
                mes={mes}
                setMes={setMes}
                onEditar={(m) => (m.tipo === 'cambio' ? setCambio(m) : setForm({ tipo: m.tipo === 'ingreso' ? 'ingreso' : 'gasto', editando: m }))}
                onBorrar={borrar}
                onPagar={setPagando}
                compraEnCurso={compraEnCurso}
                buscando={buscandoMov}
                acciones={
                  <>
                    {alertas.boton}
                    {lupa && <BotonLupa {...lupa} />}
                  </>
                }
                panel={alertas.panel}
                filtros={filtrosMov}
                setFiltros={setFiltrosMov}
                onCorregir={corregir}
              />
            )}
            {pestana === 'resumen' && (
              <Resumen
                datos={datos}
                mes={mes}
                setMes={setMes}
                acciones={alertas.boton}
                panel={alertas.panel}
              />
            )}
            {pestana === 'lista' && (
              <Suspense fallback={<p className="vacio">Cargando…</p>}>
                <Lista
                  datos={datos}
                  invitacion={invitacion}
                  setInvitacion={setInvitacion}
                  filtros={filtrosLista}
                  setFiltros={setFiltrosLista}
                  onComprar={comprarDesdeLista}
                  onVerGasto={(m) => setForm({ tipo: 'gasto', editando: m })}
                  onBorrarGasto={borrar}
                  onCorregir={corregir}
                />
              </Suspense>
            )}
            {pestana === 'tareas' && (
              <Suspense fallback={<p className="vacio">Cargando…</p>}>
                <Tareas
                  datos={datos}
                  invitacion={invitacionTareas}
                  setInvitacion={setInvitacionTareas}
                />
              </Suspense>
            )}
            {pestana === 'ajustes' && (
              <Ajustes
                datos={datos}
                onRespaldo={alertas.revisarRespaldo}
              />
            )}
          </main>

          {pestana !== 'ajustes' && (
            <div className={'flotantes' + (pestana === 'lista' ? ' sobre-total' : '')}>
              {sesion && gastosCompra.length > 0 && (
                <button className="pagar" onClick={() => setPagando(sesion.compraId)}>
                  Pagar {textoTotal(totalCompra(gastosCompra))}
                </button>
              )}
              {pestana !== 'lista' && pestana !== 'tareas' && (
                <button className="fab" aria-label="Nuevo gasto" onClick={() => setForm({ tipo: 'gasto' })}>
                  +
                </button>
              )}
            </div>
          )}

          <Pestanas pestana={pestana} setPestana={setPestana} calculadora={calculadora} setCalculadora={setCalculadora} />
        </>
      )}

      {calculadora && <Calculadora cotizaciones={datos.cotizaciones} monedas={todasMonedas(datos.monedasExtra)} onCerrar={() => setCalculadora(false)} />}

      {cambio && (
        <HojaCambio
          datos={datos}
          editando={cambio === 'nuevo' ? undefined : cambio}
          onBorrar={borrar}
          onCerrar={() => setCambio(null)}
        />
      )}

      {pagando && gastosPagando.length > 0 && (
        <Pagar
          key={pagando}
          datos={datos}
          lugar={gastosPagando.find((g) => g.lugar)?.lugar}
          enCurso={pagando === compraEnCurso}
          gastos={gastosPagando}
          onCerrar={() => setPagando(null)}
          onPagado={(texto) => {
            const listas = pagando === compraEnCurso ? [...new Set(gastosPagando.flatMap((g) => g.listaItem?.listaId ?? []))] : []
            setPagando(null)
            setVersionSesion((v) => v + 1)
            avisar(texto)
            listas.forEach((id) => cerrarListaPagada(id, yo))
          }}
        />
      )}

      <Avisos />
    </div>
  )
}
