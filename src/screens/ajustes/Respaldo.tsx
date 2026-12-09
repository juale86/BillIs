import { useRef } from 'react'
import { avisar, avisarError } from '../../lib/avisos'
import { confirmar } from '../../lib/dialogos'
import { exportarCSV, exportarJSON, importarJSON } from '../../lib/respaldo'

/** Exportar e importar el respaldo, y exportar a CSV. `onRespaldo`: después de exportar o restaurar. */
export function Respaldo({ onRespaldo }: { onRespaldo: () => void }) {
  const refArchivo = useRef<HTMLInputElement>(null)

  async function importar(f: File) {
    const ok = await confirmar({
      titulo: '¿Restaurar este respaldo?',
      texto: 'Reemplaza todos los datos de este teléfono por los del archivo.',
      boton: 'Restaurar',
      peligro: true,
    })
    if (!ok) return
    try {
      await importarJSON(f)
      avisar('Respaldo restaurado')
      onRespaldo()
    } catch (e) {
      avisarError(e instanceof Error ? e.message : 'No se pudo importar')
    }
  }

  return (
    <div className="tarjeta">
      {/* Una caja abierta: la flecha sale por la boca hacia arriba a la derecha al exportar y entra desde arriba a la izquierda al importar. */}
      <div className="respaldo-cab">
        <h3>Respaldo</h3>
        <div className="botones-respaldo">
          <button
            className="icono borde respaldo"
            aria-label="Exportar respaldo"
            title="Exportar respaldo"
            onClick={() =>
              exportarJSON().then(() => {
                avisar('Respaldo exportado')
                onRespaldo()
              })
            }
          >
            <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11.5l9-3.5 9 3.5-9 3.5z" />
            <path d="M3 11.5v7l9 3.5 9-3.5v-7M12 15v7" />
            <path d="M3 11.5L1 14.5l9 3.5 2-3M21 11.5l2 3-9 3.5-2-3" />
              <path d="M12 12.5L18.5 2.5" className="halo" />
              <path d="M12 12.5L18.5 2.5M14 2.8l4.5-.3.5 4.4" />
            </svg>
          </button>
          <button className="icono borde respaldo" aria-label="Exportar CSV" title="Exportar CSV" onClick={() => exportarCSV()}>
            <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 6.5A1.5 1.5 0 0 1 4.5 5H11l4 4v11.5a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 3 20.5z" />
              <path d="M11 5v4h4" />
              <text x="4.3" y="18.6" fontSize="5.2" fontWeight="700" fill="currentColor" stroke="none">
                CSV
              </text>
              <path d="M9.5 12.5L20.5 3" className="halo" />
              <path d="M9.5 12.5L20.5 3M15.5 3h5v5" />
            </svg>
          </button>
          <button className="icono borde respaldo" aria-label="Importar respaldo" title="Importar respaldo" onClick={() => refArchivo.current?.click()}>
            <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 11.5l9-3.5 9 3.5-9 3.5z" />
            <path d="M3 11.5v7l9 3.5 9-3.5v-7M12 15v7" />
            <path d="M3 11.5L1 14.5l9 3.5 2-3M21 11.5l2 3-9 3.5-2-3" />
              <path d="M5.5 2.5L12 12.5" className="halo" />
              <path d="M5.5 2.5L12 12.5M12.3 7.8l-.3 4.7-4.4-1" />
            </svg>
          </button>
        </div>
      </div>
      <p className="nota">
        Los datos viven solo en este teléfono. Exportá un respaldo y guardalo en Drive o donde quieras.
      </p>
      <input
        ref={refArchivo}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) importar(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}
