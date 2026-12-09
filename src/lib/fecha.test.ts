import { describe, expect, it } from 'vitest'
import { dia } from '../test/fabricas'
import { aInputFecha, desdeInput, fmtDiaSemana, fmtFecha, fmtHora } from './fecha'
import { amPm } from './hora'

describe('fechas DD/MM/AA', () => {
  it('fmtFecha completa con ceros', () => {
    expect(fmtFecha(dia(2026, 11, 7))).toBe('07/11/26')
  })

  it('fmtDiaSemana antepone el día, sin punto', () => {
    expect(fmtDiaSemana(dia(2026, 11, 20))).toBe('vie 20/11/26')
  })

  it('fmtHora escribe 1:05am y 6:30pm, pegado', () => {
    expect(fmtHora(dia(2026, 11, 7, 1, 5))).toBe('1:05am')
    expect(fmtHora(dia(2026, 11, 7, 18, 30))).toBe('6:30pm')
  })

  it('amPm arregla los teléfonos que escriben "a. m."', () => {
    expect(amPm('1:23 a. m.')).toBe('1:23am')
    expect(amPm('11:00 P. M.')).toBe('11:00pm')
  })
})

describe('inputs de fecha', () => {
  it('ida y vuelta con el input datetime-local', () => {
    const t = dia(2026, 11, 16, 18, 52)
    expect(aInputFecha(t)).toBe('2026-11-16T18:52')
    expect(desdeInput(aInputFecha(t))?.getTime()).toBe(t)
  })

  it('una fecha sin hora es a las 0:00, y un texto roto da null', () => {
    expect(desdeInput('2026-11-07')?.getTime()).toBe(dia(2026, 11, 7, 0, 0))
    expect(desdeInput('')).toBeNull()
  })
})
