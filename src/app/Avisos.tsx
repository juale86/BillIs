import { useEffect, useRef, useState } from 'react'
import { registrarAvisos, type Aviso } from '../lib/avisos'

/** El aviso de abajo: se registra al montarse y muestra lo que llega por `avisar()` desde cualquier pantalla. */
export function Avisos() {
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const timer = useRef<number>(undefined)

  useEffect(() => {
    registrarAvisos((a) => {
      clearTimeout(timer.current)
      setAviso(a)
      timer.current = window.setTimeout(() => setAviso(null), a.error ? 7000 : a.deshacer ? 6000 : 2500)
    })
    return () => registrarAvisos(null)
  }, [])

  function cerrar() {
    clearTimeout(timer.current)
    setAviso(null)
  }

  if (!aviso) return null
  return (
    <div
      className={'toast' + (aviso.error ? ' toast-error' : '')}
      role={aviso.error ? 'alert' : 'status'}
      onClick={aviso.error ? cerrar : undefined}
    >
      <span>{aviso.texto}</span>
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
    </div>
  )
}
