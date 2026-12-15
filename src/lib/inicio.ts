/** Qué abre la app al arrancar. Sin elegir, muestra los botones de inicio. Se guarda por teléfono. */
export type Inicio = 'movimiento' | 'calculadora' | 'tareas' | 'estadisticas'

export const OPCIONES_INICIO: { id: Inicio; etiqueta: string }[] = [
  { id: 'movimiento', etiqueta: 'Nuevo movimiento' },
  { id: 'calculadora', etiqueta: 'Calculadora' },
  { id: 'tareas', etiqueta: 'Tareas' },
  { id: 'estadisticas', etiqueta: 'Estadísticas' },
]

const CLAVE_INICIO = 'billis.inicio'

export function leerInicio(): Inicio | null {
  try {
    const v = localStorage.getItem(CLAVE_INICIO)
    return OPCIONES_INICIO.some((o) => o.id === v) ? (v as Inicio) : null
  } catch {
    return null
  }
}

/** null: volver a mostrar los botones al abrir. */
export function guardarInicio(v: Inicio | null) {
  try {
    if (v) localStorage.setItem(CLAVE_INICIO, v)
    else localStorage.removeItem(CLAVE_INICIO)
  } catch {
    /* sin almacenamiento: dura hasta cerrar */
  }
}
