import { useEffect, useState } from 'react'
import { claveCompra } from '../lib/calculos'
import type { Datos } from '../lib/datos'
import { ahora, fmtDiaSemana, fmtFecha } from '../lib/fecha'
import { fmt } from '../lib/money'
import { necesitaRespaldo } from '../lib/respaldo'

const DIA = 24 * 60 * 60 * 1000

function cuandoVence(t: number, hoy: number) {
  const dias = Math.floor((t - hoy) / DIA)
  if (dias < 0) return 'venció el ' + fmtFecha(t)
  if (dias === 0) return 'vence hoy'
  if (dias === 1) return 'vence mañana'
  return 'vence el ' + fmtDiaSemana(t)
}

/**
 * Alertas: se avisan con un botón al lado del mes y se leen debajo de él. Son las facturas por pagar
 * que vencen en los próximos 3 días o ya vencieron, y el recordatorio del respaldo.
 */
export function useAlertas({ datos, onPagar, onIrARespaldo }: {
  datos: Datos | undefined
  onPagar: (clave: string) => void
  onIrARespaldo: () => void
}) {
  const [ver, setVer] = useState(false)
  const [avisoRespaldo, setAvisoRespaldo] = useState(false)
  // Facturas cuyo aviso se descartó (hasta cerrar la app).
  const [facturasVistas, setFacturasVistas] = useState<string[]>([])

  useEffect(() => {
    necesitaRespaldo().then(setAvisoRespaldo)
  }, [])

  // Se recalcula en cada render (como cuando estaba en App): con la app abierta, pasada la medianoche cambia el día.
  const hoy = new Date(ahora()).setHours(0, 0, 0, 0)
  const facturas = (datos?.movimientos ?? [])
    .filter((m) => m.porPagar && m.fecha < hoy + 4 * DIA && !facturasVistas.includes(m.id))
    .sort((a, b) => a.fecha - b.fecha)
  const alertas = [
    ...facturas.map((m) => ({
      id: 'factura-' + m.id,
      texto: `${m.descripcion} ${cuandoVence(m.fecha, hoy)}: ${fmt(m.totalCent, m.moneda)}.`,
      accion: {
        etiqueta: 'Pagar',
        onClick: () => {
          setVer(false)
          onPagar(claveCompra(m))
        },
      },
      descartar: () => setFacturasVistas((v) => [...v, m.id]),
    })),
    ...(avisoRespaldo
      ? [
          {
            id: 'respaldo',
            texto: 'Hace más de una semana que no hacés un respaldo.',
            accion: { etiqueta: 'Ir a respaldo', onClick: onIrARespaldo },
            descartar: () => setAvisoRespaldo(false),
          },
        ]
      : []),
  ]

  const boton = alertas.length > 0 && (
    <button className="icono borde alertas" aria-label={`Alertas (${alertas.length})`} aria-pressed={ver} onClick={() => setVer(!ver)}>
      <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4z" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
        <path d="M10 21h4" stroke="currentColor" strokeWidth="2.2" />
      </svg>
      <span className="insignia-alerta">{alertas.length}</span>
    </button>
  )
  const panel = ver && alertas.length > 0 && (
    <ul className="alertas-panel" aria-label="Alertas">
      {alertas.map((a) => (
        <li key={a.id} className="banner">
          <span className="alerta-texto">
            {a.texto}{' '}
            <button className="enlace" onClick={a.accion.onClick}>
              {a.accion.etiqueta}
            </button>
          </span>
          <button className="icono" aria-label="Descartar alerta" onClick={a.descartar}>
            ✕
          </button>
        </li>
      ))}
    </ul>
  )

  return {
    boton,
    panel,
    /** Al exportar o restaurar, se vuelve a ver si hace falta recordar el respaldo. */
    revisarRespaldo: () => necesitaRespaldo().then(setAvisoRespaldo),
  }
}
