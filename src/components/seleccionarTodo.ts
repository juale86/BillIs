import type { FocusEvent } from 'react'

/** Al tocar el campo se selecciona todo, para escribir encima (como con doble clic). */
export const seleccionarTodo = (e: FocusEvent<HTMLInputElement>) => {
  const el = e.currentTarget
  // En el celular el toque mueve el cursor después del foco: se selecciona un instante después.
  setTimeout(() => el.setSelectionRange(0, el.value.length), 0)
}
