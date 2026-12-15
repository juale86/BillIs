import { Fragment, useMemo, useState } from 'react'
import { confirmar } from '../../lib/dialogos'
import { avisar, avisarError } from '../../lib/avisos'
import { Buscador } from '../../components/Buscador'
import { ordenEntre, useArrastre } from '../../components/useArrastre'
import { db, setAjuste } from '../../db/db'
import type { Moneda } from '../../db/types'
import { cambiarGrupo, borrarItem, cerrarLista, moverItem, nuevaConPendientes, restaurarItem, useItems, volverAPendiente } from '../../lib/listaCompras'
import {
  permisosDe,
  esDueno,
  filtrar,
  hayFiltrosLista,
  ordenDe,
  recientesDe,
  totales,
  type ItemLista,
  type OrdenLista,
  type Lista as TLista,
} from '../../lib/listas'
import { grupoPorId } from '../../lib/grupos'
import { fmt } from '../../lib/money'
import type { Props } from '../Lista'
import { fmtFecha } from '../../lib/fecha'
import { AgregarItem } from './AgregarItem'
import { FilaComprada, FilaPendiente } from './FilasLista'
import { HojaOpciones } from './HojaOpciones'
import { useAgregarItem } from './useAgregarItem'
import { useListaDelDia } from './useListaDelDia'

const fmtTotales = (t: [Moneda, number][]) => (t.length ? t.map(([m, c]) => fmt(c, m)).join(' + ') : fmt(0))

export function VistaLista(props: Props & { uid: string; lista: TLista; yo: string; orden: OrdenLista }) {
  const { datos, lista, uid, yo, orden, filtros, setFiltros, onComprar, onVerGasto, onBorrarGasto, onCorregir } = props
  const { items, cargando, error, pendiente } = useItems(lista.id)
  const dueno = esDueno(lista, uid)
  const cerrada = lista.cerrada
  const puede = permisosDe(lista, uid)
  /** Abierta: con permiso de editar, o con el de agregar si el ítem es tuyo. Cerrada: solo el dueño. */
  const corrige = (it: ItemLista) => (cerrada ? dueno : puede.editar || (puede.agregar && it.agregadoPorUid === uid))
  const agrega = !cerrada && puede.agregar

  const f = useAgregarItem({ datos, listaId: lista.id, items, yo, onComprar })
  const { modo, aprender, empezarAEditar } = f
  const [eligiendoGrupo, setEligiendoGrupo] = useState<ItemLista | null>(null)
  // Lo comprado arranca plegado: no molesta mientras se busca lo que falta. Con un filtro puesto se despliega
  // solo (lo que coincide se ve), y se puede plegar aparte.
  const [verComprados, setVerComprados] = useState(false)
  const [plegadosAlFiltrar, setPlegadosAlFiltrar] = useState(false)

  // Buscar y filtrar alcanza a pendientes y comprados.
  const filtrando = hayFiltrosLista(filtros)
  const todosPendientes = useMemo(() => items.filter((i) => !i.comprado), [items])
  const pendientes = filtrar(todosPendientes, filtros)
  const comprados = filtrar(
    items.filter((i) => i.comprado),
    filtros,
  ).sort((a, b) => b.modificadoEn - a.modificadoEn)
  const compradosAbiertos = filtrando ? !plegadosAlFiltrar : verComprados
  // Quién puede haber agregado: los miembros de la lista y quien haya agregado algo (aunque ya no esté).
  const quienes = new Map<string, string>(items.map((i) => [i.agregadoPorUid, i.agregadoPor]))
  for (const [u, n] of Object.entries(lista.miembros ?? {})) quienes.set(u, n)
  const personas = [...quienes].sort((a, b) => a[1].localeCompare(b[1], 'es'))
  const gastado = totales(items)

  const alfabetico = (a: ItemLista, b: ItemLista) => a.nombre.localeCompare(b.nombre, 'es')
  // Manual: por orden (lo último agregado tiene el menor). Los otros órdenes dejan arriba lo recién agregado.
  const enManual = [...pendientes].sort((a, b) => ordenDe(a) - ordenDe(b))
  const idsRecientes = orden === 'manual' ? [] : recientesDe(lista.id)
  const recientes = idsRecientes.flatMap((id) => pendientes.filter((it) => it.id === id))
  const resto = pendientes.filter((it) => !idsRecientes.includes(it.id)).sort(alfabetico)

  // Los pendientes se reordenan arrastrando la manija de cada fila (solo en orden manual).
  const { arrastrando, estilo, manija } = useArrastre((desde, hasta) => {
    const it = enManual[desde]
    const nuevoOrden = ordenEntre(enManual.map(ordenDe), desde, hasta)
    moverItem(lista.id, it.id, nuevoOrden).catch(() => avisarError('No se pudo mover el ítem'))
  })

  const miGasto = (it: ItemLista) => datos.movimientos.find((m) => m.listaItem?.itemId === it.id)
  useListaDelDia({ lista, items, cargando, dueno, yo })

  async function aPendiente(it: ItemLista) {
    const g = miGasto(it)
    const borrarGasto =
      !!g &&
      (await confirmar({
        titulo: `¿Borrar también el gasto de ${fmt(g.totalCent, g.moneda)}?`,
        texto: 'Si no, el gasto queda en Movimientos.',
        boton: 'Borrar',
        peligro: true,
      }))
    // Mientras se preguntaba el gasto pudo cambiar (otra pestaña, una corrección): se usa como está ahora,
    // y si ya lo borraron o dejó de ser de este ítem, no se toca.
    const ahora = g && (await db.movimientos.get(g.id))
    const sigue = !!ahora && !ahora.borradoEn && ahora.listaItem?.itemId === it.id
    if (sigue && borrarGasto) return onBorrarGasto(ahora)
    if (sigue) await db.movimientos.update(ahora.id, { listaItem: undefined, modificadoEn: Date.now() })
    volverAPendiente(lista.id, it.id).catch(() => avisarError('No se pudo actualizar el ítem'))
  }

  async function cerrar() {
    const ok = await confirmar({ titulo: `¿Cerrar "${lista.nombre}"?`, texto: 'Queda archivada con su total y ya nadie puede editarla.', boton: 'Cerrar' })
    if (!ok) return
    await cerrarLista(lista)
    avisar('Lista cerrada')
    if (todosPendientes.length) await ofrecerNueva()
  }

  async function ofrecerNueva() {
    const ok = await confirmar({ titulo: `¿Abrir una lista nueva con los ${todosPendientes.length} pendientes?`, texto: 'Con los mismos miembros.', boton: 'Abrir' })
    if (!ok) return
    await setAjuste('listaId', await nuevaConPendientes(lista, todosPendientes, yo))
    avisar('Lista nueva creada')
  }

  const filtrosActivos = filtros.persona
    ? [{ etiqueta: `Agregado por ${quienes.get(filtros.persona) ?? 'otro'}`, onQuitar: () => setFiltros({ ...filtros, persona: null }) }]
    : []

  /** Quita un ítem y ofrece deshacerlo. */
  function quitar(it: ItemLista) {
    borrarItem(lista.id, it.id).catch(() => avisarError('No se pudo quitar'))
    avisar(`Quitaste ${it.nombre}`, () => {
      restaurarItem(lista.id, it).catch(() => avisarError('No se pudo volver a agregar'))
    })
  }

  /** Fila de un pendiente. i: posición en la lista manual, si se puede arrastrar. */
  function filaPendiente(it: ItemLista, i?: number) {
    const arrastrable = i !== undefined && !cerrada && puede.editar && enManual.length > 1
    return (
      <FilaPendiente
        key={it.id}
        it={it}
        grupo={grupoPorId(datos.grupos, it.grupo)}
        cortos={datos.grupos.map((x) => x.corto)}
        arrastre={arrastrable ? { arrastrando: arrastrando === i, estilo: estilo(i), manija: manija(i) } : undefined}
        cerrada={cerrada}
        puedeComprar={puede.comprar}
        corrige={corrige(it)}
        onComprar={() => onComprar(lista.id, it)}
        onGrupo={() => setEligiendoGrupo(it)}
        onEditar={() => empezarAEditar(it)}
        onQuitar={() => quitar(it)}
      />
    )
  }

  const seccion = (titulo: string, filas: ItemLista[]) =>
    filas.length > 0 && (
      <Fragment key={titulo}>
        <div className="lista-sub grupo-tit">
          <span>{titulo}</span>
        </div>
        <ul className={'lista' + (orden === 'grupos' ? ' en-grupo' : '')}>{filas.map((it) => filaPendiente(it))}</ul>
      </Fragment>
    )

  return (
    <>
      {pendiente && <p className="nota">Sin conexión: se sincroniza al volver la señal.</p>}

      {cerrada && (
        <div className="banner">
          Lista cerrada el {fmtFecha(lista.cerradaEn ?? Date.now())}.{' '}
          {dueno ? 'Solo vos podés corregir sus ítems.' : 'Ya no se puede editar.'}
          {dueno && todosPendientes.length > 0 && (
            <button className="enlace" onClick={ofrecerNueva}>
              Nueva lista con {todosPendientes.length} pendientes
            </button>
          )}
        </div>
      )}

      <AgregarItem f={f} grupos={datos.grupos} filtros={filtros} setFiltros={setFiltros} agrega={agrega} puedeComprar={puede.comprar} />

      <Buscador
        abierto={modo === 'buscar'}
        conCampo={false}
        texto={filtros.texto}
        setTexto={(texto) => setFiltros({ ...filtros, texto })}
        placeholder="Buscar y filtrar"
        opciones={
          filtros.persona
            ? []
            : personas.map(([u, n]) => ({ etiqueta: `Agregado por ${n}`, onElegir: () => setFiltros({ ...filtros, persona: u }) }))
        }
        activos={filtrosActivos}
        onLimpiar={() => setFiltros({ texto: '', persona: null })}
      />

      {error && <p className="error">No se pudo leer la lista: {error}</p>}
      {cargando && !error && <p className="vacio">Cargando…</p>}
      {!cargando && items.length === 0 && !cerrada && <p className="vacio">La lista está vacía. Anotá lo que falta.</p>}
      {!cargando && filtrando && items.length > 0 && pendientes.length === 0 && comprados.length === 0 && (
        <p className="vacio">No hay coincidencias en la lista</p>
      )}

      {orden === 'manual' && enManual.length > 0 && <ul className="lista">{enManual.map((it, i) => filaPendiente(it, i))}</ul>}
      {/* Lo recién agregado va arriba de todo, sin título. */}
      {orden !== 'manual' && recientes.length > 0 && <ul className="lista">{recientes.map((it) => filaPendiente(it))}</ul>}
      {orden === 'alfabetico' && resto.length > 0 && <ul className="lista">{resto.map((it) => filaPendiente(it))}</ul>}
      {orden === 'grupos' && (
        <>
          {datos.grupos.map((g) => seccion(g.nombre, resto.filter((it) => it.grupo === g.id)))}
          {seccion('Sin grupo', resto.filter((it) => !grupoPorId(datos.grupos, it.grupo)))}
        </>
      )}

      {comprados.length > 0 && (
        <>
          <button
            className="lista-sub hechas-tit"
            aria-expanded={compradosAbiertos}
            onClick={() => (filtrando ? setPlegadosAlFiltrar(compradosAbiertos) : setVerComprados(!verComprados))}
          >
            <span>Comprados ({comprados.length})</span>
            <span aria-hidden="true">{compradosAbiertos ? '▾' : '▸'}</span>
          </button>
          {compradosAbiertos && (
            <ul className="lista">
              {comprados.map((it) => (
                <FilaComprada
                  key={it.id}
                  it={it}
                  gasto={miGasto(it)}
                  uid={uid}
                  dueno={dueno}
                  cerrada={cerrada}
                  puedeComprar={puede.comprar}
                  onVerGasto={onVerGasto}
                  onCorregir={() => onCorregir(lista.id, it)}
                  onEditar={() => empezarAEditar(it)}
                  onPendiente={() => aPendiente(it)}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {/* Fijo abajo, sobre las pestañas: la lista se desplaza por detrás. */}
      <div className="totales-lista total-pie total-fijo">
        <span className="total-fila">
          <span>
            Total
            {dueno && !cerrada && items.length > 0 && (
              <button className="enlace cerrar-lista" onClick={cerrar}>
                Cerrar lista
              </button>
            )}
          </span>
          <strong>{fmtTotales(gastado)}</strong>
        </span>
      </div>

      {eligiendoGrupo && (
        <HojaOpciones
          titulo={`Grupo de ${eligiendoGrupo.nombre}`}
          opciones={[...datos.grupos.map((g) => ({ id: g.id, etiqueta: g.nombre })), { id: '', etiqueta: 'Sin grupo' }]}
          actual={eligiendoGrupo.grupo ?? ''}
          onElegir={(id) => {
            const it = eligiendoGrupo
            aprender(it.nombre, id || null)
            cambiarGrupo(lista.id, it.id, id || null).catch(() => avisarError('No se pudo cambiar el grupo'))
          }}
          onCerrar={() => setEligiendoGrupo(null)}
        />
      )}
    </>
  )
}
