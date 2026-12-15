import type { CSSProperties } from 'react'
import { IconoLapiz } from '../../components/IconoLapiz'
import { NombreItem } from '../../components/NombreItem'
import type { useArrastre } from '../../components/useArrastre'
import type { Movimiento } from '../../db/types'
import { textoCantidad } from '../../lib/cantidad'
import type { Grupo } from '../../lib/grupos'
import type { ItemLista } from '../../lib/listas'
import { fmt } from '../../lib/money'

/** El lápiz de un ítem: corregirlo. */
function Lapiz({ it, onClick }: { it: ItemLista; onClick: () => void }) {
  return (
    <button className="icono chico-icono lapiz" aria-label={`Corregir ${it.nombre}`} onClick={onClick}>
      <IconoLapiz tam={19} />
    </button>
  )
}

/** Lo que pide la fila que se arrastra (solo en orden manual). */
interface Arrastre {
  arrastrando: boolean
  estilo: CSSProperties | undefined
  manija: ReturnType<ReturnType<typeof useArrastre>['manija']>
}

interface PropsPendiente {
  it: ItemLista
  grupo: Grupo | undefined
  /** Los nombres cortos de los grupos: el chip toma el ancho del más largo. */
  cortos: string[]
  arrastre?: Arrastre
  cerrada: boolean
  puedeComprar: boolean
  /** Puede cambiarle el grupo, corregirlo y quitarlo. */
  corrige: boolean
  onComprar: () => void
  onGrupo: () => void
  onEditar: () => void
  onQuitar: () => void
}

/** Fila de un pendiente: el círculo lo compra; tocar el nombre lo corrige arriba. Chip del grupo y ✕ si se puede corregir. */
export function FilaPendiente(props: PropsPendiente) {
  const { it, grupo: g, cortos, arrastre, cerrada, puedeComprar, corrige, onComprar, onGrupo, onEditar, onQuitar } = props
  return (
    <li className={'item-lista' + (arrastre?.arrastrando ? ' arrastrando' : '')} style={arrastre?.estilo}>
      {arrastre && (
        <span className="manija" role="button" aria-label={`Mover ${it.nombre}`} {...arrastre.manija}>
          <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
            <path d="M3 6.5h12M3 11.5h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
          </svg>
        </span>
      )}
      <button
        className="tilde"
        role="checkbox"
        aria-checked={false}
        disabled={cerrada || !puedeComprar}
        aria-label={!cerrada && !puedeComprar ? `${it.nombre} (no tenés permiso para comprar)` : `Comprar ${it.nombre}`}
        onClick={onComprar}
      >
        <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="11" cy="11" r="9.25" />
          <path d="M6.6 11.4l3 3 5.8-6.3" />
        </svg>
      </button>
      <button className="item-boton item-renglon" disabled={!corrige} aria-label={corrige ? `Corregir ${it.nombre}` : undefined} onClick={onEditar}>
        <NombreItem nombre={it.nombre} marca={it.marca} cantidad={textoCantidad(it.cantidad)} />
      </button>
      {corrige && (
        <button className={'chip-grupo' + (g ? '' : ' vacio')} aria-label={g ? `Grupo ${g.corto}, cambiar` : `Elegir grupo de ${it.nombre}`} onClick={onGrupo}>
          {/* Todos los nombres apilados e invisibles: el chip toma el ancho del más largo. */}
          <span className="chip-grupo-ancho">
            {[...cortos, 'Grupo'].map((n) => (
              <span key={n} aria-hidden="true">
                {n}
              </span>
            ))}
            <span className="chip-grupo-texto">{g ? g.corto : 'Grupo'}</span>
          </span>
          <span aria-hidden="true">▾</span>
        </button>
      )}
      {corrige && !cerrada && (
        <button className="icono chico-icono quitar" aria-label={`Quitar ${it.nombre}`} onClick={onQuitar}>
          ✕
        </button>
      )}
    </li>
  )
}

interface PropsComprada {
  it: ItemLista
  /** Tu gasto de este ítem, si lo compraste vos en este teléfono. */
  gasto: Movimiento | undefined
  uid: string
  dueno: boolean
  cerrada: boolean
  puedeComprar: boolean
  onVerGasto: (m: Movimiento) => void
  onCorregir: () => void
  onEditar: () => void
  onPendiente: () => void
}

/** Fila de un comprado: monto y quién lo compró; abre tu gasto o, si lo compró otro, el dueño lo corrige. */
export function FilaComprada(props: PropsComprada) {
  const { it, gasto: g, uid, dueno, cerrada, puedeComprar, onVerGasto, onCorregir, onEditar, onPendiente } = props
  // Lo que compró otro: el dueño lo corrige con el formulario de gasto completo.
  const ajeno = it.compradoPorUid !== uid
  const corrigeAjeno = dueno && ajeno
  return (
    <li className="item-lista comprado">
      <button
        className="item-boton"
        disabled={!g && !corrigeAjeno}
        aria-label={g ? `Ver gasto de ${it.nombre}` : corrigeAjeno ? `Corregir ${it.nombre}` : undefined}
        onClick={() => (g ? onVerGasto(g) : corrigeAjeno && onCorregir())}
      >
        <span className="item-fila">
          <NombreItem nombre={it.nombre} marca={it.marca} cantidad={textoCantidad(it.cantidad)} />
          <span className="mov-monto">{it.montoCent !== null ? fmt(it.montoCent, it.moneda ?? 'ARS') : 'sin gasto'}</span>
        </span>
        <span className="mov-det">
          compró {it.compradoPor ?? '—'}
          {it.corregidoPor && `, corrigió ${it.corregidoPor}`}
        </span>
      </button>
      {corrigeAjeno && <Lapiz it={it} onClick={onCorregir} />}
      {/* Lo suyo, cerrada la lista, el dueño lo corrige como ítem (su gasto se abre tocándolo). */}
      {dueno && cerrada && !ajeno && <Lapiz it={it} onClick={onEditar} />}
      {!cerrada && puedeComprar && (
        <button className="icono chico-icono" aria-label={`Volver ${it.nombre} a pendientes`} title="Volver a pendientes" onClick={onPendiente}>
          <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
            <path d="M1 7h12" stroke="currentColor" strokeWidth="2.5" />
          </svg>
        </button>
      )}
    </li>
  )
}
