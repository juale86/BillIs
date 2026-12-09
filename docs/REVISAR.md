# Archivos para revisar

Archivos de más de 300 líneas o difíciles de seguir. Se miran juntos antes de tocarlos; la idea es la misma que con `FormMovimiento`: primero tests de la pantalla (Vitest Browser Mode), después dividir.

| Archivo | Líneas | Por qué | Idea |
|---|---|---|---|
| `src/components/FormMovimiento.tsx` | 722 (era 1019) | 28 `useState`; `guardar` (~130 líneas) arma el movimiento, guarda la factura, pregunta por las cuotas y maneja la compra en curso | Sacar el armado del movimiento a una función pura (`armarMovimiento`) con tests, y el estado a un reducer o un hook `useFormMovimiento` |
| `src/screens/lista/VistaLista.tsx` | 658 | El JSX del componente ocupa ~300 líneas (pendientes, comprados, edición en línea, agregar, filtros) y `filaPendiente` es una función de render de ~60 dentro; 10 `useState` | `FilaItem` y la barra de agregar como componentes propios; la edición en línea como hook |
| `src/screens/Movimientos.tsx` | 560 | `compra()` (~115 líneas), `detalle()` y `filaAjena` dibujan una compra adentro de la pantalla; mezcla agrupar por día, correcciones y lo de otros | `TarjetaCompra` como componente; agrupar por día/compra a `lib` (puro, con test) |
| `src/App.tsx` | 522 | 18 `useState`: navegación, formulario abierto, avisos, Pagar, invitaciones, sincronización con la lista | Avisos y formulario abierto a hooks (`useAvisos`, `useFormAbierto`); `sincronizarItem` y `comprarDesdeLista` a `lib` |
| `src/screens/Ajustes.tsx` | 418 | Muchas secciones en un solo componente (etiquetas, métodos, categorías, grupos, monedas, respaldo) con sus handlers | Una sección por componente (`AjustesEtiquetas`, `AjustesGrupos`…) |
| `src/lib/listaCompras.ts` | 409 | Ya es solo Firebase (lo puro pasó a `listas.ts` en 1.28.1). Sigue largo por los hooks de suscripción | Opcional: hooks (`useItems`, `useCompradosDeOtros`, `useMisListas`) a `listasEnVivo.ts` |
