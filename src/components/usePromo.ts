import { useMemo, useState } from 'react'
import type { Promo } from '../db/types'
import { leerNumero } from '../lib/cantidad'
import { parseMonto, montoAInput } from '../lib/money'
import { cantidadSugerida } from '../lib/promo'
import type { TipoPromo } from './CamposPromo'

/** Los dos números de la promo como se escriben (lleva/paga, unidad nº/% off, % off o el total). */
function textosDe(p: Promo | undefined): [string, string] {
  if (p?.tipo === 'nxm') return [String(p.lleva), String(p.paga)]
  if (p?.tipo === 'nesima') return [String(p.n), String(p.pct)]
  if (p?.tipo === 'pct') return [String(p.pct), '']
  if (p?.tipo === 'manual') return [montoAInput(p.totalCent), '']
  return ['', '']
}

const POR_DEFECTO: Record<string, [string, string]> = { nxm: ['3', '2'], nesima: ['2', '70'], pct: ['20', ''], manual: ['', ''] }

/** La promo del formulario de gasto: el tipo, sus dos números escritos y la promo que resulta. */
export function usePromo(inicial: Promo | undefined) {
  const [tipo, setTipo] = useState<TipoPromo>(inicial?.tipo ?? '')
  const [a, setA] = useState(() => textosDe(inicial)[0])
  const [b, setB] = useState(() => textosDe(inicial)[1])

  const promo: Promo | undefined = useMemo(() => {
    switch (tipo) {
      case 'nxm':
        return { tipo: 'nxm', lleva: leerNumero(a, 3), paga: leerNumero(b, 2) }
      case 'nesima':
        return { tipo: 'nesima', n: leerNumero(a, 2), pct: leerNumero(b, 50) }
      case 'pct':
        return { tipo: 'pct', pct: leerNumero(a, 0) }
      case 'manual':
        return { tipo: 'manual', totalCent: parseMonto(a) ?? 0 }
      default:
        return undefined
    }
  }, [tipo, a, b])

  /** Cambia el tipo con sus números por defecto y devuelve cuántas unidades pide (3 en un 3x2; si no, 1). */
  function elegir(t: TipoPromo): number {
    setTipo(t)
    const [da, db] = POR_DEFECTO[t] ?? ['', '']
    setA(da)
    setB(db)
    if (t === 'nxm') return cantidadSugerida({ tipo: t, lleva: 3, paga: 2 })
    if (t === 'nesima') return cantidadSugerida({ tipo: t, n: 2, pct: 70 })
    return 1
  }

  return {
    tipo,
    a,
    b,
    setA,
    setB,
    promo,
    elegir,
    limpiar: () => setTipo(''),
    /** "Otra (escribo el total)" sin el total escrito. */
    faltaTotal: tipo === 'manual' && !(parseMonto(a) ?? 0),
    /** Para saber si hay algo escrito sin guardar. */
    escrito: [tipo, tipo && a, tipo && b],
  }
}
