import type { useArrastre } from './useArrastre'

/** La manija ≡ de una fila que se reordena arrastrando (lista de compras y grupos en Ajustes). */
export function Manija({ nombre, props }: { nombre: string; props: ReturnType<ReturnType<typeof useArrastre>['manija']> }) {
  return (
    <span className="manija" role="button" aria-label={`Mover ${nombre}`} {...props}>
      <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
        <path d="M3 6.5h12M3 11.5h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    </span>
  )
}
