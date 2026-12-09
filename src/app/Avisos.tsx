import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { registrarAvisos, type Aviso } from '../lib/avisos'

/** Cuánto dura cada aviso: los errores y los que tienen Deshacer, más. */
const duracion = (a: Aviso) => (a.error ? 7000 : a.deshacer ? 6000 : 2500)
/** Deslizado más de esto (en px) hacia un costado, se va. */
const UMBRAL = 80
const R = 9
const VUELTA = 2 * Math.PI * R

/**
 * El aviso de abajo: se registra al montarse y muestra lo que llega por `avisar()` desde cualquier pantalla.
 * Con Deshacer lleva un círculo que se vacía hasta que se va. Todos se cierran con la cruz o deslizándolos
 * hacia un costado; los errores, también tocándolos.
 */
export function Avisos() {
  const [aviso, setAviso] = useState<(Aviso & { n: number }) | null>(null)
  /** Cuánto se corrió con el dedo (para dibujarlo) y si se está deslizando. */
  const [dx, setDx] = useState(0)
  const [arrastrando, setArrastrando] = useState(false)
  // Lo mismo para los handlers, que pueden llegar seguidos antes de que se vuelva a dibujar.
  const gesto = useRef<{ desde: number; dx: number } | null>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    let n = 0
    registrarAvisos((a) => {
      clearTimeout(timer.current)
      gesto.current = null
      setDx(0)
      setArrastrando(false)
      setAviso({ ...a, n: ++n })
      timer.current = window.setTimeout(() => setAviso(null), duracion(a))
    })
    return () => registrarAvisos(null)
  }, [])

  function cerrar() {
    clearTimeout(timer.current)
    setAviso(null)
  }

  function bajar(e: PointerEvent<HTMLDivElement>) {
    // Un toque en los botones no es deslizar.
    if ((e.target as HTMLElement).closest('button')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    gesto.current = { desde: e.clientX, dx: 0 }
    setArrastrando(true)
  }
  function mover(e: PointerEvent<HTMLDivElement>) {
    if (!gesto.current) return
    gesto.current.dx = e.clientX - gesto.current.desde
    setDx(gesto.current.dx)
  }
  function soltar() {
    if (!gesto.current) return
    const lejos = Math.abs(gesto.current.dx) > UMBRAL
    gesto.current = null
    setArrastrando(false)
    setDx(0)
    if (lejos) cerrar()
  }

  if (!aviso) return null
  return (
    <div
      className={'toast' + (aviso.error ? ' toast-error' : '') + (arrastrando ? ' arrastrando' : '')}
      role={aviso.error ? 'alert' : 'status'}
      style={dx ? { transform: `translateX(${dx}px)`, opacity: 1 - Math.min(Math.abs(dx) / 200, 0.7) } : undefined}
      onClick={aviso.error ? cerrar : undefined}
      onPointerDown={bajar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
    >
      {aviso.deshacer && (
        // La cuenta regresiva: el aro se vacía en lo que dura el aviso (key: arranca de nuevo con cada uno).
        <svg key={aviso.n} className="toast-cuenta" width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
          <circle cx="11" cy="11" r={R} className="toast-cuenta-fondo" />
          <circle
            cx="11"
            cy="11"
            r={R}
            className="toast-cuenta-aro"
            strokeDasharray={VUELTA}
            style={{ animationDuration: `${duracion(aviso)}ms` }}
          />
        </svg>
      )}
      <span className="toast-texto">{aviso.texto}</span>
      {aviso.deshacer && (
        <button
          className="enlace"
          onClick={() => {
            aviso.deshacer!()
            cerrar()
          }}
        >
          {aviso.boton ?? 'Deshacer'}
        </button>
      )}
      <button className="toast-cerrar" aria-label="Cerrar aviso" onClick={cerrar}>
        ×
      </button>
    </div>
  )
}
