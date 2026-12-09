import { describe, expect, it } from 'vitest'
import { evaluar, mostrar, teclear } from './calculadora'

/** Teclea una secuencia de teclas desde la pantalla vacía. */
const teclas = (...ts: string[]) => ts.reduce(teclear, '')

describe('teclear', () => {
  it('un operador nuevo reemplaza al anterior', () => {
    expect(teclas('5', '+', '×')).toBe('5×')
  })

  it('deja escribir un negativo después de × o ÷', () => {
    expect(teclas('5', '×', '−', '2')).toBe('5×−2')
  })

  it('no acepta dos puntos en el mismo número y completa el 0 adelante', () => {
    expect(teclas('.', '5', '.')).toBe('0.5')
  })

  it('después de un paréntesis o un % multiplica solo', () => {
    expect(teclas('(', '2', ')', '3')).toBe('(2)×3')
    expect(teclas('2', '(')).toBe('2×(')
  })

  it('no cierra un paréntesis que no se abrió', () => {
    expect(teclas('2', ')')).toBe('2')
  })
})

describe('evaluar', () => {
  it('respeta la precedencia y los paréntesis', () => {
    expect(evaluar('2+3×4')).toBe(14)
    expect(evaluar('(2+3)×4')).toBe(20)
  })

  it('% como en la calculadora de bolsillo: 200 + 10% = 220', () => {
    expect(evaluar('200+10%')).toBe(220)
    expect(evaluar('200−10%')).toBe(180)
    expect(evaluar('50%')).toBe(0.5)
    expect(evaluar('200×10%')).toBe(20)
  })

  it('ignora el operador colgado al final y cierra paréntesis solos', () => {
    expect(evaluar('5+')).toBe(5)
    expect(evaluar('(2+3')).toBe(5)
  })

  it('dividir por cero o una expresión vacía no da número', () => {
    expect(evaluar('1÷0')).toBeNull()
    expect(evaluar('')).toBeNull()
  })
})

describe('mostrar', () => {
  it('hasta 10 cifras, sin ceros de más ni −0', () => {
    expect(mostrar(0.1 + 0.2)).toBe('0.3')
    expect(mostrar(1 / 3)).toBe('0.3333333333')
    expect(mostrar(-0)).toBe('0')
  })
})
