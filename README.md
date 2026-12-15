<p align="center">
  <img src="public/pwa-192x192.png" width="96" alt="Ícono de BillIs: un billete de 100 con alas saludando">
</p>

<h1 align="center">BillIs</h1>

<p align="center">
  La lista de compras compartida que se convierte en tus gastos mientras comprás.<br>
  <a href="https://juale86.github.io/BillIs/"><strong>juale86.github.io/BillIs</strong></a>
</p>

---

BillIs es una aplicación web progresiva (PWA) para Android. En casa, cualquiera anota lo que falta en una **lista de compras compartida**; en el súper, cada producto que metés al changuito se tilda cargando su precio, y quienes comparten la lista lo ven al instante. En la caja pagás la compra **una sola vez**, y lo que compraste ya quedó anotado como gasto, con tu parte si lo pagó otra persona.

Alrededor de eso, es una libreta de gastos e ingresos con la menor fricción posible: la app abre directo en lo que elijas (nuevo movimiento, calculadora, tareas o estadísticas), el lugar y el pagador se recuerdan y el último precio de cada producto se precarga.

Los gastos se guardan **solo en el teléfono**. Lo único que pasa por internet son las **listas de compras** y las **tareas** compartidas, que usan Firebase.

<p align="center">
  <img src="docs/capturas/formulario.png" width="240" alt="Formulario de nuevo gasto">
  <img src="docs/capturas/movimientos.png" width="240" alt="Movimientos del mes agrupados por compra">
  <img src="docs/capturas/pagar.png" width="240" alt="Pagar una compra eligiendo el método de pago">
  <img src="docs/capturas/tareas.png" width="240" alt="Tareas compartidas de un viaje, por subsección">
</p>

## Funcionalidades

### Listas de compras compartidas
- **Varias listas** (súper, ferretería, un cumpleaños), cada una con su propio link para compartir.
- Inicio de sesión con **Google**; quien abre el link **pide unirse** y el dueño **aprueba**: **Aceptar** (puede agregar), **Solo ver** (entra sin permisos, para mirar) o **Rechazar**.
- El dueño renombra (lápiz) y borra (✕, con confirmación) cada lista desde el menú, la cierra y **da permisos** a cada miembro: por defecto solo agregar; con un toque, también comprar o editar todo. Cerrada, solo el dueño corrige sus ítems.
- Un **+** flotante crea una lista nueva.
- Dos campos fijos arriba, que no se van al desplazar la lista: **Agregar a la lista** (con cantidad, marca y grupo) y **Buscar y filtrar**, que busca entre lo pendiente y lo comprado y filtra por quién lo agregó.
- **Agregar** pone el ítem arriba; **Agregar y comprar** además abre el gasto, para lo que encontrás en el súper sin tenerlo anotado.
- Cada ítem en un renglón: producto, marca y cantidad (`x2`) pegados, igual que en Movimientos; los chips de grupo tienen todos el mismo ancho; tocarlo abre arriba el formulario con sus datos para corregirlos y la **✕** lo quita, con **Deshacer**.
- Tres órdenes que se alternan con un botón: **manual** (arrastrando ≡, lo último primero), **alfabético** y **por grupos** de compra (Almacén, Bebidas, Frescos, Carnicería, Verdulería, Congelados, Mascotas, Limpieza, Herramientas). El grupo se adivina por el nombre, se corrige con un toque y se recuerda. Los grupos se renombran, borran, agregan y ordenan (arrastrando ≡) desde Ajustes.
- El **círculo** de un ítem abre el formulario de gasto con todo precargado; al guardar pasa a **Comprados** con su monto, visible para todos. Los comprados van plegados bajo su título; al buscar o filtrar, los que coinciden se despliegan. Tocar un comprado abre su gasto y el botón − lo devuelve a pendientes.
- El dueño **corrige lo que compró otro miembro** con el mismo formulario de gasto completo (en la lista con el lápiz, o en Movimientos tocando el renglón gris). Debajo de cada campo cambiado ve lo que había cargado esa persona, siempre contra lo primero que cargó; la corrección se aplica también al gasto en el teléfono de quien compró.
- **Total** de la lista en vivo, siempre visible abajo; al lado, **Cerrar lista** la archiva y ofrece empezar otra con lo que quedó pendiente. También se cierra cuando el dueño paga la compra, y si quedó de otro día pregunta si empezar una nueva.
- Funciona **sin señal** y se sincroniza al volver la conexión.


### Carga rápida
- **Gasto o ingreso** con un interruptor (solo al cargar uno nuevo; al editar o comprar de la lista el tipo queda fijo); formulario compacto, sin títulos: cada campo se explica con un ejemplo.
- **Producto, marca y cantidad** en una línea (la cantidad vacía vale 1 y al tocarla se selecciona para pisarla; con más de 1, el precio es por unidad y el total se ve grande debajo); el "Siguiente" del teclado salta al precio; **autocompletado** de producto y marca desde el historial, con el **último precio pagado** precargado (por producto, marca y lugar). Las sugerencias buscan desde el principio de cada palabra: "pan" sugiere "Pan lactal", no "Compañero".
- **Lugar, fecha y pagador** se recuerdan entre cargas; el botón **Ubicar** toma la posición del GPS y, si ya compraste cerca, completa el lugar solo; la categoría se va completando mientras escribís el producto (por lo ya cargado, por el lugar o adivinándola por el nombre, como el grupo en la lista); las marcas ya compradas aparecen como chips dentro del campo Marca.
- **Precios anteriores** de un producto: dónde y a cuánto lo compraste cada vez, el más barato y cuánto subió.
- **Promociones**: NxM (3x2), N-ésima unidad con descuento (2ª al 70 %), porcentaje y "otra" con total manual; muestra el precio por unidad y el ahorro.
- **Cuotas** en cualquier moneda (pesos, dólares o las que agregues): cargás el total financiado o el valor de cada cuota y se reparte por mes; calcula el interés.
- **Fechas en DD/MM/AA** en toda la app (17/11/26).
- **Montos con puntos de miles** mientras escribís (1.250.000), y la letra se achica para que el número entre entero.
- Si cerrás el formulario con algo escrito, pregunta antes de descartarlo.
- **Pesos, dólares, reales o cualquier otra moneda** (las otras se activan en Ajustes; con **+ Otra moneda** se busca cualquiera, ej. euro o sol peruano, y se trae sola su cotización de hoy), con totales separados por moneda. Un gasto nuevo arranca en la moneda del último que cargaste.
- **Etiquetas** libres (por ejemplo *Brasil* para un viaje): se escriben en el gasto, sugiere las que ya usaste y se administran en Ajustes. Una etiqueta **fija** se pone sola en cada gasto nuevo hasta que la sacás; arriba de Movimientos se ve cuál está puesta.

### Compras y "Pagar"
- Cada gasto que cargás se suma a la **compra** en curso; el formulario solo pide qué compraste y cuánto salió.
- Si el gasto empieza una compra (no hay otra en curso), el botón principal es **Guardar y pagar** y abre Pagar enseguida: un gasto suelto se carga de una vez. Para varios productos, **Guardar y agregar otro** y al final **Pagar**.
- El botón **Pagar** muestra el ticket y su total, y es un formulario donde se eligen **método de pago, cuotas, pagador y tu parte** una sola vez para toda la compra. El pagador se elige de un desplegable con vos, las personas que ya cargaste y quienes comparten tu lista; **Otra persona…** pide un nombre nuevo (para "pagó mi pareja y le debo la mitad").
- **Medios de pago con tipo**: efectivo, billeteras (Mercado Pago, Personal Pay, Arq…), débito, tarjeta de crédito y transferencia. Las tarjetas dicen **de quién son**: pagando con la tarjeta de otra persona, queda como quien pagó y te calcula la deuda. Las **cuotas** se ofrecen solo con tarjeta de crédito; con cuotas, escribís el **total financiado** o el **valor de cada cuota** (se calcula el otro) y Pagar te muestra el **interés**: "6 cuotas de $ 165.000 · interés 16,5%".
- Los formularios se cierran sin guardar con la **X** de arriba a la derecha.
- En Movimientos cada compra (terminada o en curso) muestra su **Total** con cómo se pagó; tocándolo se corrige el pago de toda la compra.

### Facturas por pagar
- En un gasto nuevo, el interruptor **Factura por pagar** pide el **vencimiento** y la cantidad de **cuotas**: carga una por mes, por pagar (ideal para un plan de pagos, el alquiler del contrato o una factura que llega antes de pagarla).
- En Movimientos dicen "vence 16/11" y "Por pagar, cuota 1 de 3" (en rojo si vencieron); tocando el Total se pagan con el mismo formulario de Pagar.
- **Nº de factura** opcional: se ve al pie ("Por pagar, cuota 1 de 3, Nº 0001-55"), se encuentra con la lupa y sale en el CSV.
- Al **editar una cuota**, la app pregunta si el cambio va **solo para esa o también para las que siguen** (monto, nombre, número, vencimiento…). A las siguientes solo les llega lo que cambiaste.
- La **campanita** avisa las que vencen en los próximos 3 días o ya vencieron, con un botón **Pagar**. Resumen muestra cuánto queda por pagar en el mes.

### Deudas compartidas
- Campo **pagador** y **mi parte** (todo, mitad, nada o %): si pagó otra persona, le debés tu parte; si pagaste vos y compartís, te deben la diferencia.
- **Saldos con personas** dentro de Resumen (solo aparece si hay deudas), por moneda, con registro de pagos para saldar.

### Tareas
- Pestaña **Tareas** con **secciones** (por ejemplo Viaje o Casa) y, dentro de cada una, **subsecciones** (Qué hacer allá, Cosas para buscar, Comprar antes). **Todo** muestra todas juntas.
- Cada tarea tiene **responsable**, **fecha límite** (las vencidas en rojo, las de hoy resaltadas) y **nota**; se tilda con un toque, queda quién la hizo y se puede deshacer. Al tildarla se puede anotar una **conclusión** (cómo terminó), que se ve en Hechas y se corrige en la hoja de la tarea. La última que agregás queda **arriba**. Subsección, responsable y fecha se eligen en un botón desplegable a la derecha del campo para agregar. Arriba, cuántas van hechas, y el chip **Mías**.
- Cada sección se **comparte** por link como las listas (piden unirse y el dueño aprueba; el menú ⋯ de la sección muestra un punto rojo mientras haya pedidos), o se deja solo para vos. El orden de las secciones en la barra se cambia desde el menú ⋯ (‹ ›) y queda guardado en el teléfono. Permisos: agregar y tildar por defecto; editar las de otros, si el dueño lo da.

### Historial de cada gasto
- Al abrir un gasto se ve quién lo cargó y cuándo, quién hizo el último cambio y cuándo, y qué cambió (antes tachado, después). Mientras editás, debajo de cada campo cambiado aparece lo que se había cargado.

### Consulta
- **Movimientos** del mes agrupados por día y por compra (las flechas saltan entre los meses que tienen movimientos): la última compra se ve abierta y las anteriores plegadas, con su total y su categoría en chico (si es de un solo producto, se titula con lo que compraste, "Carga SUBE", y el lugar pasa al renglón chico); edición y borrado con deshacer. Si guardás algo con fecha de otro mes, el aviso lo dice ("Gasto guardado en octubre") y su botón **Ver** te lleva a ese mes. Si algo falla (sin conexión, un respaldo que no es de BillIs) lo dice el aviso de abajo, con un punto rojo, sin ventanas que frenen la pantalla. Borrar o quitar algo no pregunta: el aviso de abajo trae **Deshacer** con un círculo de cuenta regresiva, y se cierra con la cruz o deslizándolo; las demás confirmaciones y los nombres se piden en un diálogo de la app, no en las ventanitas del navegador. Cada compra abierta tiene su propia **lupa** y su **orden** (como se cargó, A..Z o por grupos), y muestra también lo que otros compraron de la misma lista compartida, con el total real y "Solo lo tuyo".
- **Resumen** mensual (el ícono de barras de abajo): ingresos, gastos (solo tu parte), balance, gastos por categoría, cuotas pendientes y saldos con personas. Compara con el mes anterior ("+28% vs octubre", también por categoría) y, tocando una categoría, le ponés un **presupuesto mensual**: la barra se mide contra él y se pone roja si te pasaste. Arriba, **Por mes** o una **#etiqueta**: todo lo del viaje junto, sin importar el mes, con el total en pesos y quién le debe a quién.
- **Cambio de moneda** (con otras monedas activadas): "Vendí US$ 500, recibí $725.000" (o reales) desde el formulario. No cuenta como gasto ni ingreso: pasa la plata de una moneda a la otra en el balance del Resumen.
- **Búsqueda** en movimientos y en las listas, con filtros por chip (también por #etiqueta): los aplicados pasan a la izquierda con ✕ y siguen visibles. En Movimientos busca por defecto en el **último año**, con un selector Este mes / 3 meses / Un año / Todo.
- **Calculadora** al lado del engranaje: + − × ÷ %, paréntesis, coma decimal, C y borrar uno. Se apoya sobre las pestañas, muestra el resultado mientras escribís y tocando afuera se cierra recordando la última cuenta; sin historial. A la izquierda del = está el **conversor de moneda** (pesos, reales, dólares y las que agregues): los dos montos en una línea, "500 🇦🇷 ≈ 1,81 🇧🇷", con banderas dibujadas que abren las otras monedas; tocando el de la derecha convierte al revés. Las cotizaciones se cargan en Ajustes como "1 US$ = 1.450 ARS", en números grandes, o se traen de internet con ↻ (la oficial del día).

### Datos y apariencia
- Al pie de Ajustes, **☕ Invitar un cafecito**: BillIs es gratis y sin anuncios; el botón abre [Cafecito](https://cafecito.app/juale6125) para quien quiera apoyarlo.
- **Respaldo** completo en JSON (exportar e importar), exportación a **CSV** compatible con Excel y aviso si pasó más de una semana sin respaldo.
- Tema **automático, claro u oscuro**, con el estilo "libreta prolija": esquinas suaves, rayas finas y sombra solo en lo que flota.
- Si algo falla, la app muestra el error y un botón para recargar en lugar de quedar en blanco.
- Instalable como app: ícono propio y accesos directos **Gasto** e **Ingreso** al mantener apretado el ícono.

## Tecnología

| Área | Herramientas |
|---|---|
| Interfaz | [React 19](https://react.dev) + TypeScript, [Vite](https://vite.dev) |
| Datos locales | IndexedDB con [Dexie](https://dexie.org) (`dexie-react-hooks` para consultas reactivas) |
| Listas y tareas compartidas | [Firebase](https://firebase.google.com): Cloud Firestore con caché offline y Authentication (Google) |
| PWA | [`vite-plugin-pwa`](https://vite-pwa-org.netlify.app) (Workbox) y `@vite-pwa/assets-generator` para los íconos |
| Tipografía | Barlow (textos) y Barlow Semi Condensed (montos), autoalojadas con Fontsource |
| Calidad | `tsc` estricto, [oxlint](https://oxc.rs) y tests con [Vitest](https://vitest.dev): la lógica en Node, las pantallas en Chromium (Browser Mode) y las reglas de Firestore contra el emulador |
| Publicación | GitHub Actions → GitHub Pages |

### Decisiones de arquitectura
- **Local primero.** Todos los gastos viven en IndexedDB. Cada registro tiene ID UUID, fechas de creación y modificación, y borrado lógico, para poder sincronizar en el futuro.
- **Montos en centavos enteros**, para evitar errores de redondeo; se muestran con `Intl.NumberFormat('es-AR')`.
- **Firebase solo donde hace falta.** Firestore y Auth se cargan de forma diferida, recién al abrir Listas o Tareas, así el formulario abre rápido.
- **La seguridad está en las reglas.** La clave web de Firebase es pública por diseño; los permisos los aplica [`firestore.rules`](firestore.rules) y la clave está restringida por sitio y por API. Las reglas tienen sus propios tests ([`reglas/`](reglas/firestore.rules.test.ts)): alguien ajeno no ve los ítems, un miembro no se da permisos, solo el dueño aprueba, cierra y borra.
- **Firebase separado de la lógica.** `lib/listas.ts` tiene los tipos, los permisos y el armado de lo que se guarda, sin Firebase y con tests; `lib/listaCompras.ts` solo habla con Firestore.

## Estructura

```
src/
├── App.tsx               Navegación, compra abierta, sincronización gasto ↔ lista
├── components/           Formulario de movimiento, Pagar, compartir y miembros, buscador, chips, arrastre, errores
├── screens/              Movimientos, Resumen, Saldos, Listas, Tareas, Ajustes
├── db/                   Esquema Dexie y tipos del modelo
└── lib/                  Cálculos (promos, cuotas, saldos), sugerencias, sesión de compra,
                          grupos de compra, historial, respaldo, tema, filtros, tareas y cliente de Firebase
src/**/*.test.ts(x)      Tests de Vitest al lado del archivo que prueban (.tsx: pantallas en el navegador)
reglas/                   Tests de firestore.rules contra el emulador
docs/DISEÑO.md            Decisiones de diseño y temas pendientes
docs/TESTS.md             Qué se prueba y qué tests faltan
firestore.rules           Reglas de seguridad de las listas y las tareas
```

## Desarrollo

**Requisitos:** Node.js 24 o superior.

```bash
git clone git@github.com:juale86/BillIs.git
cd BillIs
npm install
```

Las listas compartidas necesitan la clave web de Firebase en un archivo `.env.local` (no se sube al repositorio):

```bash
VITE_FIREBASE_API_KEY=tu-clave
```

Sin ese archivo la app funciona igual y solo las listas quedan desactivadas.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173/BillIs/` |
| `npm run build` | Verificación de tipos y build de producción con service worker |
| `npm run preview` | Sirve el build en `http://localhost:4173/BillIs/` |
| `npm run lint` | Análisis estático con oxlint |
| `npm test` | Tests de la lógica y de las pantallas con Vitest (`npm run test:watch` los repite al guardar). La primera vez: `npx playwright install chromium` |
| `npm run test:reglas` | Tests de `firestore.rules`: levanta el emulador de Firestore (requiere **Java 21**) |
| `npm run cobertura` | Porcentaje de código cubierto por los tests (instala `@vitest/coverage-v8` sin sumarlo al proyecto); detalle en `coverage/index.html` |

### Emuladores de Firebase

Para probar las listas sin tocar la base real (requiere **Java 21**):

```bash
npx firebase-tools emulators:start --only auth,firestore
VITE_EMULADORES=1 npm run dev
```

El emulador de Auth reemplaza el inicio de sesión con Google por cuentas de prueba.

## Publicación

Cada push a `main` ejecuta [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml), que corre los tests (lógica, pantallas y reglas de Firestore), compila la app y la publica en GitHub Pages. Si un test falla, no se publica. La clave de Firebase se inyecta desde el secret del repositorio `VITE_FIREBASE_API_KEY`.

Otras tareas:

```bash
# Reglas de Firestore
npx firebase-tools deploy --only firestore:rules

# Íconos de la PWA, a partir de public/logo.svg
npx pwa-assets-generator

# Versión (se muestra en Ajustes): minor para funcionalidades, patch para arreglos
npm version minor --no-git-tag-version
```

## Instalación en Android

1. Abrí [juale86.github.io/BillIs](https://juale86.github.io/BillIs/) en Chrome.
2. Menú ⋮ → **Agregar a pantalla principal**.
3. La primera vez aparecen cuatro botones (Nuevo movimiento, Calculadora, Tareas, Estadísticas): marcá "Al abrir" debajo de uno para que la app abra siempre ahí (se cambia en Ajustes). Manteniendo apretado el ícono aparecen los accesos **Gasto** e **Ingreso**.

La versión instalada se ve al final de **Ajustes** y se actualiza sola al abrir la app con conexión.

## Privacidad

- Gastos, ingresos, personas y saldos se guardan **solo en el navegador del teléfono**. Exportá un respaldo con frecuencia: borrar los datos de Chrome los elimina.
- Las listas compartidas guardan en Firestore el nombre de cada ítem, cantidad, marca, quién lo agregó o compró, el monto pagado y los nombres de los miembros. El detalle del gasto (promociones, cuotas, tu parte) nunca sale del teléfono.
- La app no usa analíticas ni publicidad.

## Documentación

Las decisiones de diseño, el modelo de datos y los temas pendientes están en [`docs/DISEÑO.md`](docs/DISEÑO.md).
