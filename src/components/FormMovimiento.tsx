import { CamposPromo } from './CamposPromo'
import { confirmar } from '../lib/dialogos'
import { normalizar } from '../db/db'
import type { GastoCargado, Movimiento } from '../db/types'
import type { Datos } from '../lib/datos'
import { ETIQUETA_CAMPO, textoCampo, type CampoCarga } from '../lib/historial'
import { fmt } from '../lib/money'
import { sugerirCategoria } from '../lib/sugerencias'
import { ahora } from '../lib/fecha'
import { BotonCerrar } from './BotonCerrar'
import { MetodoCuotas } from './MetodoCuotas'
import { CampoEtiquetas } from './CampoEtiquetas'
import { HistorialMov } from './HistorialMov'
import { CamposFactura } from './CamposFactura'
import { CampoLugar } from './CampoLugar'
import { FechaMov } from './FechaMov'
import { FilaProducto } from './FilaProducto'
import { CampoMonto } from './CampoMonto'
import { PreciosAnteriores } from './PreciosAnteriores'
import { BotonesForm } from './BotonesForm'
import { useFormMovimiento } from './useFormMovimiento'
import { guardarForm } from './guardarForm'

export type TipoForm = 'gasto' | 'ingreso'

/** El dueño de una lista corrige lo que compró otro miembro: el mismo formulario, pero se guarda en la lista. */
export interface Correccion {
  /** Quién lo compró. */
  quien: string
  /** Lo que tiene cargado ahora (con las correcciones anteriores). */
  actual: GastoCargado
  /** Lo que cargó quien lo compró: los cambios se muestran siempre contra esto. */
  original: GastoCargado
  corregidoPor: string | null
  corregidoEn: number | null
  /** Se marcó comprado sin gasto: se puede dejar sin precio. */
  sinMonto: boolean
  onGuardar: (g: GastoCargado) => void
}

export interface PropsForm {
  datos: Datos
  tipoInicial: TipoForm
  editando?: Movimiento
  /** Datos iniciales (ej. desde la lista de compras). */
  prefill?: { descripcion: string; marca?: string; cantidad?: number; listaItem?: Movimiento['listaItem']; agregadoPor?: string }
  /** 'lista': se abrió tocando un ítem de la lista de compras (Cancelar / Guardar, vuelve a la lista). */
  contexto?: 'lista'
  onCerrar: () => void
  onBorrar?: (m: Movimiento) => void
  /** Se llama con el movimiento guardado (alta o edición). */
  onGuardadoMov?: (m: Movimiento) => void
  /** Mes que se está viendo: si lo guardado cae en otro, el aviso ofrece ir a verlo. */
  mes?: number
  setMes?: (mes: number) => void
  /** "Guardar y pagar": abre Pagar para esa compra. */
  onPagar?: (compraId: string) => void
  /** Abre el cambio de moneda (solo con "Usar otras monedas"). */
  onCambio?: () => void
  /** "Ya comprado, sin gasto" (solo desde la lista). */
  onSinGasto?: () => void
  correccion?: Correccion
}

export function FormMovimiento(props: PropsForm) {
  const { datos, tipoInicial, editando, prefill, contexto, onCerrar, onBorrar, onPagar, onCambio, onSinGasto, correccion } = props
  const f = useFormMovimiento({ datos, tipoInicial, editando, prefill, contexto, correccion })
  const {
    agregarOpcion, ahorro, autocompletar, cambiarTipo, cant, cantidad, categoriaId, categoriaManual, categorias,
    cats, chipsMarca, comentario, contado, cuotasFactura, descripcion, dicc, distintos, elegirDescripcion,
    elegirPromo, empiezaCompra, error, esFactura, esGasto, escrito, escritoAlAbrir, etiquetas, factura, fecha,
    fechaManual, guardando, lugar, marca, metodoPagoId, metodos, moneda, monedas, movimientos, nFactura, nombreYo,
    nroFactura, opcionesMoneda, pf, precio, precioCent, promo, puedeFactura, quienCargo, refDesc, refPrecio,
    referencia, setCantidad, setCategoriaId, setCategoriaManual, setComentario, setCuotasFactura, setDescripcion,
    setEsFactura, setEtiquetas, setFecha, setFechaManual, setLugar, setMarca, setMetodoPagoId, setMoneda,
    setNroFactura, setPrecio, setPrecioTocado, setUbicacion, setVerPromo, setVerSugDesc, sugDesc, sugLugares,
    tipo, ubicacion, ubicando, ubicar, verPromo
  } = f
  const campoEtiquetas = <CampoEtiquetas valor={etiquetas} onCambio={setEtiquetas} todas={datos.etiquetas} />
  /** Debajo de los campos cambiados, lo que se había cargado. */
  const antes = (...campos: CampoCarga[]) =>
    referencia &&
    campos
      .filter((c) => distintos.has(c))
      .map((c) => (
        <p key={c} className="antes">
          {ETIQUETA_CAMPO[c]} {quienCargo}: <span>{textoCampo(c, referencia)}</span>
        </p>
      ))
  /** La X: si hay algo escrito sin guardar, pregunta antes de perderlo. */
  async function cerrar() {
    if (escrito !== escritoAlAbrir) {
      const ok = await confirmar({
        titulo: editando ? '¿Descartar los cambios?' : `¿Descartar este ${esGasto ? 'gasto' : 'ingreso'}?`,
        texto: 'Lo que escribiste no se guarda.',
        boton: 'Descartar',
        peligro: true,
      })
      if (!ok) return
    }
    onCerrar()
  }

  const guardar = (otro: boolean, pagar = false) => guardarForm(f, props, otro, pagar)

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault()
        guardar(!editando && !correccion && contexto !== 'lista')
      }}
    >
      <header className="form-cab">
        {correccion ? (
          <h2 className="tipo tipo-fijo tipo-gasto">
            <span className="tipo-texto">Corregir lo que compró {correccion.quien}</span>
          </h2>
        ) : editando || contexto === 'lista' ? (
          // Editando o comprando de la lista el tipo ya está decidido: solo el título, sin switch.
          <h2 className={'tipo tipo-fijo tipo-' + tipo}>
            <span className="tipo-texto">{editando ? 'Editar' : 'Nuevo'} {esGasto ? 'gasto' : 'ingreso'}</span>
          </h2>
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={!esGasto}
            aria-label="Es un ingreso"
            className={'tipo tipo-' + tipo}
            onClick={() => cambiarTipo(esGasto ? 'ingreso' : 'gasto')}
          >
            <span className="tipo-pista" aria-hidden="true">
              <span className="tipo-bola" />
            </span>
            <span className="tipo-texto">Nuevo {esGasto ? 'gasto' : 'ingreso'}</span>
          </button>
        )}
        <BotonCerrar onClick={cerrar} />
      </header>

      <div className="campos">
        {monedas.length > 1 && onCambio && !editando && !correccion && contexto !== 'lista' && (
          <button type="button" className="enlace" onClick={onCambio}>
            {monedas.length === 2 && monedas[1] === 'USD'
              ? '¿Vendiste o compraste dólares? Cargá un cambio de moneda'
              : '¿Cambiaste plata a otra moneda? Cargá un cambio de moneda'}
          </button>
        )}
        {contexto === 'lista' && onSinGasto && (
          <button type="button" className="enlace" onClick={onSinGasto}>
            Ya comprado, sin gasto
          </button>
        )}
        <FilaProducto
          refDesc={refDesc}
          esGasto={esGasto}
          descripcion={descripcion}
          onDescripcion={(d) => {
            setDescripcion(d)
            setVerSugDesc(true)
            // La categoría se va completando mientras se escribe, hasta que la elijas a mano.
            if (!categoriaManual) {
              const c = d.trim() ? sugerirCategoria(movimientos, tipo, d, lugar, dicc) : undefined
              if (c || !d.trim()) setCategoriaId(c ?? '')
            }
          }}
          sugerencias={sugDesc}
          onVerSugerencias={setVerSugDesc}
          onElegir={elegirDescripcion}
          onSiguiente={() => {
            setVerSugDesc(false)
            refPrecio.current?.focus()
            // Si conoce el último precio lo completa y lo deja seleccionado para escribir encima.
            if (descripcion.trim()) autocompletar(descripcion, marca, lugar, true)
          }}
          onSalir={() => {
            setVerSugDesc(false)
            if (descripcion.trim() && !precio) autocompletar(descripcion, marca, lugar, false)
          }}
          marca={marca}
          onMarca={setMarca}
          chipsMarca={chipsMarca}
          onElegirMarca={(m) => {
            setMarca(m)
            autocompletar(descripcion, m, lugar, true)
          }}
          onSalirMarca={() => autocompletar(descripcion, marca, lugar, false)}
          cantidad={cantidad}
          onCantidad={setCantidad}
        />
        {antes('descripcion', 'marca', 'cantidad')}

        <div className="fila fila-base">
          <CampoMonto
            refMonto={refPrecio}
            tipo={tipo}
            etiqueta={esGasto ? (cant > 1 ? 'Precio unitario' : 'Precio') : 'Monto'}
            valor={precio}
            onValor={(v) => {
              setPrecio(v)
              setPrecioTocado(true)
            }}
            moneda={moneda}
            monedas={opcionesMoneda}
            onMoneda={setMoneda}
          />
          <FechaMov
            fecha={fecha}
            vence={factura}
            conAhora={fechaManual && !editando && !correccion && !factura}
            onFecha={(t) => {
              setFecha(t)
              setFechaManual(true)
            }}
            onAhora={() => {
              setFecha(ahora())
              setFechaManual(false)
            }}
          />
        </div>
        {antes('precioUnitCent', 'moneda', 'fecha')}
        {esGasto && !correccion && <PreciosAnteriores movimientos={movimientos} descripcion={descripcion} sinId={editando?.id} />}

        {esGasto && !verPromo && (
          <button type="button" className="enlace" onClick={() => setVerPromo(true)}>
            + Promo
          </button>
        )}

        {esGasto && verPromo && (
          <CamposPromo tipo={pf.tipo} a={pf.a} b={pf.b} onTipo={elegirPromo} onA={pf.setA} onB={pf.setB} />
        )}

        {esGasto && (cant > 1 || promo) && precioCent !== null && (
          // Con cantidad, el precio de arriba es por unidad: el total se ve más grande.
          <p className={'calculo' + (cant > 1 ? ' destacado' : '')}>
            Total {fmt(contado, moneda)}
            {cant > 1 && <>, {fmt(Math.round(contado / cant), moneda)} c/u</>}
            {ahorro > 0 && <>, ahorrás {fmt(ahorro, moneda)}</>}
          </p>
        )}
        {antes('promo', 'totalCent')}

        <CamposFactura
          puede={puedeFactura}
          activa={esFactura}
          onActiva={setEsFactura}
          cuotas={cuotasFactura}
          onCuotas={setCuotasFactura}
          n={nFactura}
          fecha={fecha}
          montoCent={contado}
          moneda={moneda}
          editando={editando}
          nro={nroFactura}
          onNro={setNroFactura}
        />

        <div className="fila">
          <label className="campo crece">
            <select
              aria-label="Categoría"
              value={categoriaId}
              onChange={(e) => {
                if (e.target.value === '+') return void agregarOpcion('categoria')
                setCategoriaId(e.target.value)
                setCategoriaManual(true)
              }}
            >
              <option value="">Categoría</option>
              {cats.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
              <option value="+">+ Nueva…</option>
            </select>
          </label>
          {!correccion && esGasto && campoEtiquetas}
          {!esGasto && (
            <MetodoCuotas
              etiqueta="Medio de cobro"
              sinEtiqueta
              vacio="Medio de cobro"
              // Con tarjeta se paga, no se cobra: Crédito y Débito no se ofrecen (salvo que ya lo tenga).
              metodos={metodos.filter((m) => !/^(credito|debito)\b/.test(normalizar(m.nombre)) || m.id === metodoPagoId)}
              metodoId={metodoPagoId}
              onMetodo={setMetodoPagoId}
              onNuevoMetodo={() => void agregarOpcion('metodo')}
            />
          )}
        </div>
        {antes('categoria')}
        {/* En un ingreso, el renglón de la categoría ya lleva el medio de cobro: las etiquetas van abajo. */}
        {!correccion && !esGasto && campoEtiquetas}

        <CampoLugar
          lugar={lugar}
          esGasto={esGasto}
          conUbicacion={esGasto && !correccion}
          ubicacion={ubicacion}
          ubicando={ubicando}
          sugerencias={sugLugares}
          onLugar={setLugar}
          onListo={(l) => autocompletar(descripcion, marca, l, false)}
          onUbicar={ubicar}
          onUbicacion={setUbicacion}
        />
        {antes('lugar')}
        {esGasto && !correccion && !factura && (
          <p className="nota">
            {editando
              ? 'Método de pago, cuotas, pagador y tu parte se cambian tocando el Total de la compra.'
              : empiezaCompra && onPagar && contexto !== 'lista'
                ? 'Método de pago, cuotas, pagador y tu parte se eligen después de "Guardar y pagar". Para cargar varios productos de la misma compra, usá "Guardar y agregar otro".'
                : 'Método de pago, cuotas, pagador y tu parte se eligen al tocar Pagar.'}
          </p>
        )}

        {/* Al cargar se omiten: se eligen en Pagar. Al editar un gasto se pueden corregir acá. */}

        <label className="campo">
          <input
            value={comentario}
            placeholder="Comentario - Opcional"
            aria-label="Comentario"
            autoComplete="off"
            onChange={(e) => setComentario(e.target.value)}
          />
        </label>
        {antes('comentario')}

        {error && <p className="error">{error}</p>}

        {(editando || correccion) && <HistorialMov editando={editando} correccion={correccion} yo={nombreYo} categorias={categorias} />}

        {editando && onBorrar && (
          <button type="button" className="peligro" onClick={() => onBorrar(editando)}>
            Borrar movimiento
          </button>
        )}
        {prefill?.agregadoPor && <p className="nota agregado-por">Lo agregó a la lista {prefill.agregadoPor}</p>}
      </div>

      <BotonesForm
        modo={correccion ? 'correccion' : editando ? 'editando' : factura ? 'factura' : contexto === 'lista' ? 'lista' : 'nuevo'}
        guardando={guardando}
        pagarAlGuardar={empiezaCompra && !!onPagar}
        onGuardar={(pagar) => guardar(false, pagar)}
      />
    </form>
  )
}
