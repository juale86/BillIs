import { afterEach, describe, expect, it } from 'vitest'
import { confirmar, pedirTexto, registrarDialogos, type Dialogo } from './dialogos'

/** Registra un <Dialogos /> de mentira que guarda lo que se le pide mostrar. */
function montar() {
  const vistos: (Dialogo | null)[] = []
  registrarDialogos((d) => vistos.push(d))
  return { vistos, abierto: () => vistos.at(-1)! }
}

afterEach(() => registrarDialogos(null))

describe('diálogos de la app', () => {
  it('sin <Dialogos /> montado no se acepta nada', async () => {
    expect(await confirmar({ titulo: '¿Borrar?' })).toBe(false)
  })

  it('confirmar da true al aceptar y false al cancelar', async () => {
    const ui = montar()
    const si = confirmar({ titulo: '¿Borrar?' })
    ui.abierto().responder('')
    expect(await si).toBe(true)

    const no = confirmar({ titulo: '¿Borrar?' })
    ui.abierto().responder(null)
    expect(await no).toBe(false)
  })

  it('pedirTexto abre con el valor escrito y devuelve lo que se respondió', async () => {
    const ui = montar()
    const nombre = pedirTexto({ titulo: 'Nombre de la lista' })
    expect(ui.abierto().valor).toBe('')
    ui.abierto().responder('Súper')
    expect(await nombre).toBe('Súper')
    expect(ui.vistos.at(-1)).toBeNull()
  })

  it('abrir otro cancela el que estaba abierto', async () => {
    const ui = montar()
    const primero = confirmar({ titulo: 'Uno' })
    const viejo = ui.abierto()
    const segundo = confirmar({ titulo: 'Dos' })
    expect(await primero).toBe(false)
    viejo.responder('')
    ui.abierto().responder('')
    expect(await segundo).toBe(true)
  })

  it('al desmontarse, lo abierto cuenta como cancelado', async () => {
    montar()
    const p = confirmar({ titulo: '¿Salir?' })
    registrarDialogos(null)
    expect(await p).toBe(false)
  })
})
