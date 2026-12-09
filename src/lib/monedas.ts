/**
 * Las monedas: peso, dólar y real vienen de fábrica; cualquier otra (euro, sol, rupia…) se agrega en Ajustes
 * y queda guardada en `monedasExtra`. Nombres y signos salen de Intl, así sirven para cualquier código ISO.
 */
import type { Moneda } from '../db/types'

export const CLAVE_EXTRA = 'monedasExtra'

/** Las de fábrica, en el orden en que se muestran. */
const DE_FABRICA: Moneda[] = ['ARS', 'USD', 'BRL']

const NOMBRES: Record<string, [string, string]> = {
  ARS: ['Peso argentino', 'Pesos'],
  USD: ['Dólar', 'Dólares'],
  BRL: ['Real brasileño', 'Reales'],
}
const SIGNOS: Record<string, string> = { ARS: '$', USD: 'US$', BRL: 'R$' }

const mayuscula = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Una parte del monto formateado (el nombre o el signo de la moneda). */
function parte(codigo: string, display: 'name' | 'narrowSymbol', n: number): string {
  try {
    const f = new Intl.NumberFormat('es-AR', { style: 'currency', currency: codigo, currencyDisplay: display })
    return f.formatToParts(n).find((p) => p.type === 'currency')?.value ?? codigo
  } catch {
    return codigo
  }
}

/** "Euro", "Sol peruano". */
export const nombreMoneda = (m: Moneda) => NOMBRES[m]?.[0] ?? mayuscula(parte(m, 'name', 1))

/** "Euros", "Soles peruanos": para "Venta de euros" y los botones de cada moneda. */
export const nombreMonedas = (m: Moneda) => NOMBRES[m]?.[1] ?? mayuscula(parte(m, 'name', 2))

/**
 * El signo que va delante del monto: $, US$, R$, €, £. Si el signo corto es "$" (peso chileno, dólar
 * canadiense…) o no hay, va el código (CLP), para no confundirlo con el peso.
 */
export function simbolo(m: Moneda): string {
  if (SIGNOS[m]) return SIGNOS[m]
  const corto = parte(m, 'narrowSymbol', 1)
  return corto.includes('$') || /^[A-Z]{3}$/.test(corto) ? m : corto
}

/** Todas las monedas que conoce el teléfono (ISO 4217), con su nombre, en orden alfabético. */
export function catalogo(): { codigo: Moneda; nombre: string }[] {
  const codigos = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('currency') : []
  return codigos.map((c) => ({ codigo: c, nombre: nombreMoneda(c) })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
}

/** Las de fábrica y las agregadas, sin repetir. */
export const todasMonedas = (extra: Moneda[]): Moneda[] => [...new Set([...DE_FABRICA, ...extra])]
