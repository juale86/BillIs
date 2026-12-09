/**
 * Conversor de moneda de la calculadora. Cada cotización dice cuántos dólares vale una unidad
 * de esa moneda (el real, 0,18; el peso, 0,00065), y se convierte pasando por el dólar.
 * Las cotizaciones se cargan a mano en Ajustes o se traen de internet (traerCotizacion).
 */

/** Código de moneda → cuántos dólares vale una unidad. */
export type Cotizaciones = Record<string, number>

export const CLAVE_COTIZACIONES = 'cotizaciones'
const COTIZACIONES_INICIALES: Cotizaciones = { ARS: 0.00065, BRL: 0.18, USD: 1 }

/** Las guardadas sobre las iniciales; el dólar siempre vale 1. */
export const cotizacionesDesde = (guardadas: Cotizaciones | null): Cotizaciones => ({
  ...COTIZACIONES_INICIALES,
  ...(guardadas ?? {}),
  USD: 1,
})

/** null si falta la cotización de alguna de las dos monedas. */
export function convertir(monto: number, de: string, a: string, cot: Cotizaciones): number | null {
  const d = cot[de]
  const h = cot[a]
  if (!d || !h) return null
  return de === a ? monto : (monto * d) / h
}

/** Una cotización con cuatro cifras: 1.450, 0,9231. */
export const fmtCot = (v: number) => v.toLocaleString('es-AR', { maximumSignificantDigits: 4 })

/** Para mostrar un monto convertido: dos decimales, o cuatro cifras si es menor que uno. */
export function redondear(v: number): number {
  if (v !== 0 && Math.abs(v) < 1) return Number(v.toPrecision(4))
  return Math.round(v * 100) / 100
}

/**
 * Cuántos dólares vale hoy una unidad de la moneda, según una API gratis y sin clave (currency-api,
 * cotización oficial del día). null si no hay internet o no la conoce. Solo se pide la tabla del dólar:
 * no se manda nada del usuario.
 */
export async function traerCotizacion(codigo: string): Promise<number | null> {
  const fuentes = [
    'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json',
    'https://latest.currency-api.pages.dev/v1/currencies/usd.min.json',
  ]
  for (const url of fuentes) {
    try {
      const r = await fetch(url)
      if (!r.ok) continue
      const porDolar = ((await r.json()) as { usd?: Record<string, number> }).usd?.[codigo.toLowerCase()]
      return porDolar && porDolar > 0 ? 1 / porDolar : null
    } catch {
      // Sin internet o la fuente caída: probar la otra.
    }
  }
  return null
}
