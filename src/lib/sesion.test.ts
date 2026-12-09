import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cerrarSesion, guardarPagador, guardarSesion, sesionAbierta, sesionActual, ultimoPagador } from './sesion'

const HORA = 60 * 60 * 1000

beforeEach(() => {
  const datos = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => datos.get(k) ?? null,
    setItem: (k: string, v: string) => void datos.set(k, v),
    removeItem: (k: string) => void datos.delete(k),
  })
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(2026, 10, 15, 12))
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('compra en curso', () => {
  it('sin compra guardada, sesionActual da una nueva vacía y no hay ninguna abierta', () => {
    expect(sesionAbierta()).toBeNull()
    expect(sesionActual()).toMatchObject({ lugar: '' })
  })

  it('cada gasto guardado la mantiene: sigue la misma compra con el mismo lugar', () => {
    guardarSesion({ compraId: 'c1', lugar: 'Coto' })
    vi.advanceTimersByTime(HORA)
    expect(sesionActual()).toMatchObject({ compraId: 'c1', lugar: 'Coto' })
  })

  it('vence a las 2 h sin actividad', () => {
    guardarSesion({ compraId: 'c1', lugar: 'Coto' })
    vi.setSystemTime(Date.now() + 2 * HORA)
    expect(sesionAbierta()).toBeNull()
    expect(sesionActual().compraId).not.toBe('c1')
  })

  it('Pagar la cierra, pero el último pagador se recuerda aparte', () => {
    guardarSesion({ compraId: 'c1', lugar: 'Coto' })
    guardarPagador('Ana')
    cerrarSesion()
    expect(sesionAbierta()).toBeNull()
    expect(ultimoPagador()).toBe('Ana')
  })

  it('si el almacenamiento falla, el formulario arranca vacío sin romperse', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    })
    expect(() => guardarSesion({ compraId: 'c1', lugar: 'Coto' })).not.toThrow()
    expect(sesionAbierta()).toBeNull()
  })
})
