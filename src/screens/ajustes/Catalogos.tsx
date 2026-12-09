import { useState } from 'react'
import { HojaMetodo } from '../../components/HojaMetodo'
import { db, normalizar, nuevoBase } from '../../db/db'
import type { Categoria, MetodoPago } from '../../db/types'
import { avisar } from '../../lib/avisos'
import type { Datos } from '../../lib/datos'
import { pedirTexto } from '../../lib/dialogos'
import { ahora } from '../../lib/fecha'
import { titularOtro, tipoDe, TIPOS_METODO } from '../../lib/metodos'
import { FilaEditable } from './Filas'

type Tabla = 'metodosPago' | 'categorias'

async function renombrar(tabla: Tabla, item: MetodoPago | Categoria) {
  const nombre = await pedirTexto({ titulo: `Renombrar "${item.nombre}"`, valor: item.nombre, boton: 'Renombrar' })
  if (!nombre || nombre === item.nombre) return
  await db.table(tabla).update(item.id, { nombre, modificadoEn: ahora() })
  avisar(`Renombraste "${item.nombre}" a "${nombre}"`, () =>
    db.table(tabla).update(item.id, { nombre: item.nombre, modificadoEn: Date.now() }),
  )
}

/** Sin confirmar: el aviso ofrece Deshacer. Los movimientos que lo usan lo conservan. */
async function borrar(tabla: Tabla, item: MetodoPago | Categoria) {
  const t = ahora()
  await db.table(tabla).update(item.id, { borradoEn: t, modificadoEn: t })
  avisar(`Borraste "${item.nombre}"`, () =>
    db.table(tabla).update(item.id, { borradoEn: null, modificadoEn: Date.now() }),
  )
}

/** Los medios de pago: se editan en la hoja (tipo y titular), no solo el nombre. */
export function MediosDePago({ datos }: { datos: Datos }) {
  const { metodos, personas, yo } = datos
  // Medio de pago abierto: uno nuevo o el que se corrige.
  const [metodo, setMetodo] = useState<MetodoPago | 'nuevo' | null>(null)
  return (
    <>
      <div className="tarjeta">
        <h3>Medios de pago</h3>
        <ul className="lista">
          {metodos.map((m) => {
            const titular = titularOtro(m, personas, yo?.id)
            const tipo = TIPOS_METODO.find((t) => t.id === tipoDe(m))?.nombre
            return (
              <FilaEditable
                key={m.id}
                nombre={m.nombre}
                // El tipo, salvo que el nombre ya lo diga ("Efectivo").
                detalle={titular ? `${tipo} de ${titular.nombre}` : tipo && normalizar(tipo) !== normalizar(m.nombre) ? tipo : undefined}
                accion="Editar"
                onRenombrar={() => setMetodo(m)}
                onBorrar={() => borrar('metodosPago', m)}
              />
            )
          })}
        </ul>
        <button className="enlace" onClick={() => setMetodo('nuevo')}>
          + Agregar
        </button>
      </div>
      {metodo && <HojaMetodo datos={datos} metodo={metodo === 'nuevo' ? undefined : metodo} onCerrar={() => setMetodo(null)} />}
    </>
  )
}

/** Las categorías de gasto o de ingreso. */
export function Categorias({ categorias, tipo }: { categorias: Categoria[]; tipo: Categoria['tipo'] }) {
  async function agregar() {
    const nombre = await pedirTexto({
      titulo: tipo === 'ingreso' ? 'Nueva categoría de ingreso' : 'Nueva categoría de gasto',
      boton: 'Agregar',
    })
    if (!nombre) return
    await db.categorias.add({ ...nuevoBase(), nombre, tipo })
  }
  return (
    <div className="tarjeta">
      <h3>{tipo === 'ingreso' ? 'Categorías de ingreso' : 'Categorías de gasto'}</h3>
      <ul className="lista">
        {categorias
          .filter((c) => c.tipo === tipo)
          .map((c) => (
            <FilaEditable key={c.id} nombre={c.nombre} onRenombrar={() => renombrar('categorias', c)} onBorrar={() => borrar('categorias', c)} />
          ))}
      </ul>
      <button className="enlace" onClick={agregar}>
        + Agregar
      </button>
    </div>
  )
}
