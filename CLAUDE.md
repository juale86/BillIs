# BillIs — guía para Claude

PWA (React 19 + TS estricto + Vite 8 + vite-plugin-pwa) para anotar gastos en Android. Publicada en GitHub Pages (`/BillIs/`) con cada push a `main`. Responder siempre en español. Detalle funcional en `docs/DISEÑO.md` (leer solo la sección que haga falta). Archivos largos para revisar: `docs/REVISAR.md`.

## Reglas de trabajo
- Cada cambio sube la versión (`npm version minor|patch --no-git-tag-version`); se ve en Ajustes.
- Actualizar `README.md` y `docs/DISEÑO.md` con cada función nueva.
- Commit y push solo cuando el usuario lo pide. Si cambió `firestore.rules`, antes del push: `npx firebase-tools deploy --only firestore:rules --project billis-juale86`.
- Cambios visuales grandes: mostrar capturas antes/después y esperar el OK.
- Verificar con `npm test` (Vitest: lógica y pantallas), `npx tsc -b`, `npm run lint` (hay 4 warnings conocidos: only-export-components en ErrorBoundary y Pagar, immutability en tareas.ts) y `npm run build`. Opcionales: `npx knip@5` (código sin usar, configurado en `knip.json`) y `npx jscpd src --min-lines 6 --min-tokens 60` (duplicados).

## Mapa del código
- `src/App.tsx`: pestañas (Movimientos, Listas, Tareas + íconos Resumen, Calculadora, Ajustes), formulario abierto (`Form`: nuevo, editando, prefill de lista, corrección), Pagar, registro de avisos con Deshacer, invitaciones `?lista=` / `?tareas=`, sincronización gasto → ítem (`sincronizarItem`).
- `src/components/FormMovimiento.tsx`: alta/edición de gasto o ingreso; modo `correccion` (el dueño corrige lo que compró otro); líneas `.antes`. El estado y los handlers están en `useFormMovimiento.ts` y el guardado en `guardarForm.ts`. Sus partes: `FilaProducto` (producto, marca, cantidad), `CampoMonto` (monto y moneda), `FechaMov` (fecha o vencimiento), `CamposPromo` + `usePromo`, `CamposFactura`, `CampoLugar` (lugar y GPS), `BotonesForm`, `HistorialMov` al pie. Íconos y hooks chicos: `IconoLapiz.tsx`, `useUltimo.ts` (ref con la última versión de una función).
- `src/components/Pagar.tsx`: método, cuotas, pagador y "mi parte" para toda una compra (también paga facturas por pagar). `HojaCambio.tsx`: cambio de moneda (`tipo: 'cambio'`). `HojaMetodo.tsx`: medio de pago (tipo y titular de la tarjeta). `CampoEtiquetas.tsx`: etiquetas del gasto.
- `src/components/Compartir.tsx`: Login, Invitacion, BotonCompartir, Miembros (permisos) — compartido entre Listas y Tareas.
- `src/screens/`: `Movimientos` (días, buscador, aplica correcciones; en `movimientos/`: `TarjetaCompra` una compra plegable con lupa, orden y pie, `Filas` el renglón de un gasto y el de lo que compró otro), `Lista` (lista de compras: login, invitación y elegir lista; `lista/VistaLista.tsx` la lista en sí con sus partes `AgregarItem` + `useAgregarItem` (agregar, lápiz y buscar), `FilasLista` (pendiente y comprado), `HojaOpciones`, `useListaDelDia` (otro día, otra lista); `lista/MenuListas.tsx` el menú), `Tareas` (secciones y vista; en `tareas/`: `AgregarTarea`, `Bloque` + `FilaTarea`, `HojaTarea`, `MenuSeccion`), `Resumen` + `ResumenEtiqueta` (todo lo de una etiqueta) + `Saldos`, `Ajustes` (en `ajustes/`: `Catalogos` medios de pago y categorías, `Etiquetas`, `Grupos`, `Respaldo`, `Filas` cotización y fila editable), `SelectorMes`.
- `src/db/`: Dexie (`movimientos`, `personas`, `metodosPago`, `categorias`, `ajustes`) y tipos (`Movimiento`, `GastoCargado`, `Historial`).
- `src/lib/`: `datos.ts` (useDatos reactivo), `listas.ts` (sin Firebase: tipos de listas e ítems, permisos, armado de lo que se guarda, filtros, orden), `listaCompras.ts` (solo Firebase: auth, suscripciones y escrituras), `tareas.ts` (tareas y subsecciones), `historial.ts` (cargaDe, cambios, aplicarCorreccion), `armarMovimiento.ts` (del formulario al `Movimiento`: montos con promo e interés, qué falta, compra en curso u otra), `listadoMovs.ts` (lo que muestra Movimientos: qué se ve, días y compras, resumen del buscador, lo de otros repartido entre tus compras, montos y secciones de una compra), `facturas.ts` (cuotas de una factura nueva, las siguientes y copiarles un cambio), `calculos.ts` (`claveCompra`), `metodos.ts` (tipo y titular de los medios de pago), `etiquetas.ts`, `conversor.ts` (cotizaciones contra el dólar, conversor de la calculadora), `promo.ts`, `sesion.ts` (compra en curso, 2 h), `avisos.ts` (`avisar(texto, deshacer?)`, `avisarError`, `accion(promesa, ok?)`: el aviso de abajo desde cualquier pantalla, sin props), `dialogos.ts` (`confirmar` / `pedirTexto` con el modal de la app: no usar `alert`/`confirm`/`prompt`, lo frena `no-alert`), `fecha.ts` (`ahora()` para los handlers: el lint no distingue handler de render), `sugerencias.ts`, `grupos.ts`, `respaldo.ts`, `tema.ts`, `money.ts` (centavos).
- `src/index.css`: un solo archivo, tokens en `:root` (claro) y oscuro duplicado en `@media` y `[data-tema='oscuro']`.

## Modelo
- Gastos solo locales (Dexie). Montos en centavos. Borrado lógico (`borradoEn`).
- Firestore `listas/{id}` con `tipo: 'compras'` (o ausente) | `'tareas'`; subcolecciones `items` y `tareas`. Permisos por miembro (agregar / comprar=tildar / editar); el dueño todo. Reglas en `firestore.rules`.
- Todo gasto nuevo entra en la compra en curso (`compraId`); Pagar la cierra.

## Probar
- Vitest, dos proyectos (`vitest.config.ts`): `logica` (`*.test.ts` al lado de cada archivo, IndexedDB en memoria) y `pantallas` (`*.test.tsx`, Browser Mode en Chromium 360×760, `src/test/ConDatos.tsx`). Ayudantes en `src/test/fabricas.ts`. Criterios y pendientes en `docs/TESTS.md`: pocos tests con nombre-frase, Firebase solo en las reglas, nada de archivos triviales.
- Reglas: `npm run test:reglas` (`reglas/firestore.rules.test.ts`, levanta el emulador; necesita Java 21: si no está, bajarlo al scratchpad y exportar `JAVA_HOME`). Si se cambia `firestore.rules`, correrlos.
- Cobertura: `npm run cobertura` (instala `@vitest/coverage-v8` sin guardarlo).
- Playwright (`playwright-core@1.49.1`, chromium en `~/.cache/ms-playwright`) instalado en el scratchpad, viewport 360×760.
- Emuladores (requieren Java 21, bajarlo al scratchpad si no está): `JAVA_HOME=… npx firebase-tools emulators:start --only auth,firestore --project billis-juale86` y build con `VITE_EMULADORES=1 VITE_FIREBASE_API_KEY=demo npx vite build --outDir <scratch>/dist-emu`. Login del emulador: popup → "Add new account" → `#email-input` → `#sign-in`.
