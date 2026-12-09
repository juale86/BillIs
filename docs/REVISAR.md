# Archivos para revisar

Archivos de más de 300 líneas o difíciles de seguir. Se miran juntos antes de tocarlos; la idea es la misma que con `FormMovimiento`: primero tests de la pantalla (Vitest Browser Mode), después dividir.

| Archivo | Líneas | Por qué | Idea |
|---|---|---|---|
| `src/components/FormMovimiento.tsx` | 689 (era 1019) | 28 `useState`. El armado del movimiento, los montos y lo que falta ya están en `lib/armarMovimiento.ts` (1.28.2); `guardar` sigue orquestando factura, cuotas siguientes, avisos y compra en curso | El estado a un reducer o un hook `useFormMovimiento` |
| `src/screens/lista/VistaLista.tsx` | 658 | El JSX del componente ocupa ~300 líneas (pendientes, comprados, edición en línea, agregar, filtros) y `filaPendiente` es una función de render de ~60 dentro; 10 `useState` | `FilaItem` y la barra de agregar como componentes propios; la edición en línea como hook |
| `src/screens/Movimientos.tsx` | 464 | `compra()` (~115 líneas), `detalle()` y `filaAjena` dibujan una compra adentro de la pantalla. El armado (días, compras, totales, lo de otros, secciones) ya está en `lib/listadoMovs.ts` desde 1.28.4. Tiene tests de pantalla desde 1.28.3 | `TarjetaCompra` como componente |
| `src/App.tsx` | 522 | 18 `useState`: navegación, formulario abierto, avisos, Pagar, invitaciones, sincronización con la lista | Avisos y formulario abierto a hooks (`useAvisos`, `useFormAbierto`); `sincronizarItem` y `comprarDesdeLista` a `lib` |
| `src/screens/Ajustes.tsx` | 418 | Muchas secciones en un solo componente (etiquetas, métodos, categorías, grupos, monedas, respaldo) con sus handlers | Una sección por componente (`AjustesEtiquetas`, `AjustesGrupos`…) |
| `src/lib/listaCompras.ts` | 409 | Ya es solo Firebase (lo puro pasó a `listas.ts` en 1.28.1). Sigue largo por los hooks de suscripción | Opcional: hooks (`useItems`, `useCompradosDeOtros`, `useMisListas`) a `listasEnVivo.ts` |
