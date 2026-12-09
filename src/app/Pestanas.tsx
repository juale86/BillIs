import type { Dispatch, SetStateAction } from 'react'

export type Pestana = 'movimientos' | 'resumen' | 'lista' | 'tareas' | 'ajustes'

/** Pestañas con texto; Resumen, la calculadora y Ajustes van como íconos a la derecha. */
const TITULOS: Partial<Record<Pestana, string>> = {
  movimientos: 'Movimientos',
  lista: 'Listas',
  tareas: 'Tareas',
}

/** La barra de abajo. Con la calculadora abierta se marca solo ella, no también la pestaña de atrás. */
export function Pestanas({ pestana, setPestana, calculadora, setCalculadora }: {
  pestana: Pestana
  setPestana: (p: Pestana) => void
  calculadora: boolean
  setCalculadora: Dispatch<SetStateAction<boolean>>
}) {
  const marcada = (p: Pestana) => !calculadora && pestana === p
  return (
    <nav
      className="tabs"
      // Tocar otra pestaña cierra la calculadora (su propio botón la alterna).
      onClickCapture={(e) => !(e.target as Element).closest('.boton-calc') && setCalculadora(false)}
    >
      {(['movimientos', 'lista', 'tareas'] as Pestana[]).map((p) => (
        <button key={p} aria-current={marcada(p)} onClick={() => setPestana(p)}>
          {TITULOS[p]}
        </button>
      ))}
      <button className="ajustes" aria-label="Resumen" aria-current={marcada('resumen')} onClick={() => setPestana('resumen')}>
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 20h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <rect x="5" y="11" width="3.6" height="7" rx="0.8" fill="currentColor" />
          <rect x="10.2" y="6" width="3.6" height="12" rx="0.8" fill="currentColor" />
          <rect x="15.4" y="13.5" width="3.6" height="4.5" rx="0.8" fill="currentColor" />
        </svg>
      </button>
      <button className="ajustes boton-calc" aria-label="Calculadora" aria-current={calculadora} onClick={() => setCalculadora((c) => !c)}>
        <svg width="20" height="22" viewBox="0 0 20 22" aria-hidden="true">
          <rect x="2" y="1.5" width="16" height="19" rx="1.5" fill="none" stroke="currentColor" strokeWidth="2" />
          <rect x="5" y="4.5" width="10" height="4" fill="currentColor" />
          <g fill="currentColor">
            <circle cx="6" cy="12.5" r="1.3" /><circle cx="10" cy="12.5" r="1.3" /><circle cx="14" cy="12.5" r="1.3" />
            <circle cx="6" cy="16.5" r="1.3" /><circle cx="10" cy="16.5" r="1.3" /><circle cx="14" cy="16.5" r="1.3" />
          </g>
        </svg>
      </button>
      <button
        className="ajustes"
        aria-label="Ajustes"
        aria-current={marcada('ajustes')}
        onClick={() => setPestana(pestana === 'ajustes' ? 'movimientos' : 'ajustes')}
      >
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="3.5" strokeDasharray="3.14 3.14" />
          <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeWidth="2" />
          <circle cx="12" cy="12" r="2" fill="currentColor" />
        </svg>
      </button>
    </nav>
  )
}
