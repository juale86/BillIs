// Para los tests de pantallas (Vitest Browser Mode): la pantalla con los datos de la base, como en App.
import type { ReactNode } from 'react'
import '../index.css'
import { Dialogos } from '../components/Dialogos'
import { useDatos, type Datos } from '../lib/datos'

/** Dibuja la pantalla con los datos reactivos de la base y los diálogos de confirmar. */
export function ConDatos({ children }: { children: (d: Datos) => ReactNode }) {
  const datos = useDatos()
  if (!datos) return null
  return (
    <>
      {children(datos)}
      <Dialogos />
    </>
  )
}
