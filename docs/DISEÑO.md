# BillIs — Diseño v1

Registro rápido de gastos e ingresos personales. PWA instalable en Android.

## Plataforma

- Vite + React + TypeScript, `vite-plugin-pwa`, Dexie (IndexedDB).
- Al abrir, desde 1.36, la app va a lo elegido en **Ajustes → Al abrir la app** (Nuevo movimiento, Calculadora, Tareas o Estadísticas = Resumen); sin elegir, muestra **cuatro botones** con esas opciones y debajo de cada uno un círculo **"Al abrir"** (uno solo marcado) para que la próxima vez abra directo ahí, con un aviso de que se cambia en Ajustes. Se guarda por teléfono (`billis.inicio` en localStorage, `lib/inicio.ts`; pantalla en `app/Inicio.tsx`). Hasta 1.35 el ícono abría siempre en "nuevo gasto". Las invitaciones (`?lista=`, `?tareas=`) y los accesos directos ganan sobre lo elegido. Accesos directos (mantener apretado): **Gasto** (`/?nuevo=gasto`) e **Ingreso** (`/?nuevo=ingreso`).
- 100 % local, pero preparado para sincronizar:
  - IDs UUID, `creadoEn` / `modificadoEn` en cada registro.
  - Borrado lógico (`borradoEn`).
- Si algo falla al dibujar, se muestra el error con un botón **Recargar** en lugar de la pantalla vacía. Si iOS corta la conexión a IndexedDB (app instalada que vuelve de segundo plano), se recarga sola una vez por minuto como máximo (desde 1.8.5).

## Formulario de gasto

Un interruptor arriba alterna Gasto / Ingreso (cambian los campos). Al editar, o al comprar un ítem de la lista, no hay interruptor: solo el título "Editar gasto" / "Nuevo gasto" (desde 1.17.2).

| Campo | Comportamiento |
|---|---|
| Descripción* | El "Siguiente" del teclado salta al precio (desde 1.10). Autocompleta del historial, solo con lo que empieza una palabra ("pan" no sugiere "Compañero", desde 1.23). Primero las que empiezan igual: "pan" sugiere "Pan lactal" antes que "Harina para pan" (desde 1.27.1; antes quedaban al final por un orden invertido). Al elegir precarga el último precio (busca por producto+marca+lugar → producto+marca → producto). Se guarda normalizada para agrupar. |
| Marca | Opcional. Las marcas ya compradas de ese producto (hasta 3, las que coinciden con lo escrito) aparecen como chips **dentro del campo**: un toque elige y las otras se van; si no está, se escribe al lado ("Otra"). Con chips, Marca y Cant bajan a su propio renglón (desde 1.18). |
| Precio* | Unitario. Precargado y seleccionado para pisar. Desde 1.22.3 se escribe con **puntos de miles** (1.250.000; la coma es el decimal y un punto al final cuenta como coma) y la letra se achica cuando el número no entra, para verlo entero antes de guardar. |
| Precios anteriores | Desde 1.29, si el producto ya se compró, debajo del precio aparece **Precios anteriores (N)**: abre una hoja con cada compra (fecha, lugar, marca y precio por unidad, de la más nueva a la más vieja), la más barata en verde, y arriba "Más barato $ X (fecha · lugar) · Subió 25% desde la primera vez" en la moneda de la última compra (`lib/precios.ts`). No cuenta el gasto que se está editando; no aparece al corregir lo de otro. |
| Cantidad | Vacía con placeholder "Cant" en letra chica; vacío = 1. Al tocarla se selecciona todo para escribir encima (desde 1.10). Con cantidad mayor que 1 el precio es por unidad, y el "Total $3.700, $1.850 c/u" de abajo se ve en letra grande (desde 1.23.1). |
| Promo | NxM, N-ésima unidad al X % off, % de descuento, Otra/manual (escribís el total). Extensible: unión discriminada por `tipo`. |
| Categoría | Una por movimiento, lista editable. Se completa **mientras se escribe** el producto, hasta que se elige a mano: mismo producto ya cargado → producto que empieza igual (desde 3 letras) → lugar → el grupo que adivina el diccionario de la lista, llevado a una categoría que exista (Almacén/Frescos/… → Súper, Herramientas → Ferretería u Hogar) (desde 1.18). No se muestra debajo de cada movimiento. |
| Lugar | Se mantiene durante la compra; se borra al "Guardar y cerrar" o tras ~2 h sin cargar. Chips con los más usados. El ejemplo del campo es "Dónde, ej. kiosco o Edenor", que sirve también para servicios (desde 1.23). |
| Fecha | Default ahora. Si se cambia a mano, se mantiene durante la compra. |
| Método de pago | Lista editable (pocos y fijos). Se mantiene durante la compra. |
| Cuotas | En cualquier moneda (hasta 1.31 solo ARS; desde 1.32 también dólares y las agregadas: un ticket es de una sola moneda y Pagar muestra "3 cuotas de US$ 100,00"). Cargás total financiado o valor de cuota y se calcula el otro. La 1ª cuota cae en el mes de compra. Todas iguales y los centavos de redondeo en la **última** (como la tarjeta), así el Resumen coincide con "6 cuotas de $14.999,83" de Pagar (desde 1.22.3; antes iban a la primera). (`diaCierre` previsto en métodos de pago, sin uso todavía.) |
| Moneda | ARS por defecto; con "Usar otras monedas", las activas (dólar, real o cualquiera agregada). Sin conversión. |
| Pagador | Se elige en Pagar con un **desplegable**: vos, las personas ya cargadas (las de "Compartido con" y los saldos) y quienes comparten la lista actual (sus nombres quedan en el teléfono al abrir Listas); **Otra persona…** pide un nombre con el diálogo de la app (desde 1.23). Se mantiene el último usado (desde 1.12). |
| Mi parte | Todo / Mitad / Nada / %. Si pagaste vos y tu parte < total, se elige con quién se comparte. Genera saldos por persona. |

Botones: **Guardar y agregar otro** y **Guardar**. Desde 1.23, si el gasto empieza una compra (no hay otra en curso, o el lugar es otro), el principal dice **Guardar y pagar**: guarda y abre Pagar para ese gasto, así un gasto suelto (SUBE, una factura) no queda "en curso". Con ítems ya en curso vuelve a decir Guardar; los ingresos siempre dicen Guardar. Cerrar Pagar sin confirmar lo deja en curso, como antes. La nota de abajo del lugar lo explica. Para salir sin guardar, una **X arriba a la derecha** del título (desde 1.12, en lugar de Cancelar al pie; igual en Pagar). Desde 1.22.3, si escribiste algo (producto, marca, precio, cantidad, promo o comentario) la X pregunta "¿Descartar este gasto?" antes de perderlo; vacío cierra directo.

## Ingreso

Descripción, monto, categoría de ingreso, origen, medio de cobro, fecha, moneda. Sin persona. El medio de cobro no ofrece Crédito ni Débito (con tarjeta se paga, no se cobra), salvo que el ingreso ya tenga uno (desde 1.22.3).

## Saldos

- Pagó otro → le debés `mi parte`.
- Pagaste vos y tu parte < total → la contraparte te debe la diferencia.
- "Saldar" registra un movimiento `pagoDeuda` (no cuenta como gasto).
- Saldos por persona y por moneda.

## Pantallas

La barra de abajo marca una sola pestaña: con la calculadora abierta, solo ella (desde 1.22.3). El final de cada pantalla deja lugar para los botones flotantes (+ y Pagar), así no tapan el último monto.

1. **Movimientos**: por día y compra, filtro de mes. Las flechas del mes saltan solo entre meses con movimientos y el actual (desde 1.12). Las compras plegadas muestran en chico su categoría (si todos sus gastos son de la misma) y, si son de un solo producto, se titulan con el producto ("Carga SUBE") y el lugar pasa al renglón chico; abiertas siguen tituladas con el lugar (desde 1.23). Editar / borrar con deshacer. Guardar un movimiento con fecha de otro mes (o moverlo a otro al editarlo) avisa "Gasto guardado en octubre de 2026" con un botón **Ver** que cambia a ese mes: antes parecía desaparecer (desde 1.23; el aviso acepta un texto de botón además de Deshacer). Cada compra abierta con más de un ítem tiene, a la derecha del título, **su propia lupa** (busca en descripción y marca de esa compra) y **su botón de orden**: manual (como se cargó), A..Z o por grupos (el grupo se adivina como en la lista). Duran mientras la app está abierta (desde 1.15). El botón de plegar/desplegar (flecha) es un botón propio, siempre a la derecha; al desplegar, la lupa y el orden aparecen a su izquierda (desde 1.18). Si la compra tiene ítems de una lista compartida, también muestra **lo que otros miembros compraron de esa lista**, en gris y con "compró Ana": se ven, se buscan y se ordenan, pero solo quien lo compró lo cambia. Se une por el **id de la lista** (que ya guardan los gastos comprados desde ella, en `listaItem`); si usaste la lista en más de una compra, cada ítem va a la más cercana en el tiempo. El pie muestra **"Total"** (el real, con lo de todos; sin nombres, porque la lista puede tener muchos miembros, desde 1.18.3) y **"Solo lo tuyo"**; Resumen y Saldos siguen contando solo lo tuyo, porque lo de Ana ya está en su teléfono (desde 1.16).
2. **Resumen del mes** (ícono de barras en la barra de abajo, desde 1.20): ingresos, gastos (solo tu parte; cuotas repartidas por mes), balance, por categoría, cuotas pendientes. Por moneda, pesos primero. Desde 1.25:
   - **Comparación con el mes anterior**: debajo de Gastos, "+28% vs octubre" (rojo si sube, verde si baja), y lo mismo en cada categoría ("+20% vs oct"). No aparece si el mes anterior fue cero.
   - **Presupuesto por categoría** (solo en pesos): tocar una categoría pide su presupuesto mensual (vacío lo quita; el diálogo acepta texto vacío con `vacioOk`). Con presupuesto, la barra se mide contra él y debajo dice "de $50.000"; si te pasaste, la barra y el texto van en rojo: "te pasaste $35.200 de $150.000". Las categorías con presupuesto aparecen aunque no tengan gastos ese mes. Se guardan en este teléfono (`presupuestos` en ajustes: id de categoría → centavos).
   - **Cambio de moneda**: no suma a Ingresos ni a Gastos; entra en el **Balance** de cada moneda (vendiste US$ 500: el balance en dólares baja 500 y el de pesos sube $725.000), con la nota "Cambio de moneda: +$725.000 (ya está en el balance)".
3. **Saldos**: dentro de Resumen, debajo del mes (desde 1.8.1). Quién te debe / a quién le debés, botón "Saldar"; la sección no aparece si estás al día.
4. **Ajustes**: tu nombre, métodos de pago, categorías, monedas, grupos de la lista, respaldo. Métodos, categorías y grupos se renombran, borran y agregan; renombrar y borrar muestran un aviso con **Deshacer** (borrar ya no pide confirmación) (desde 1.14). Los **errores** (no se pudo iniciar sesión, crear una lista o sección, aceptar un pedido, importar un respaldo…) usan el mismo aviso de abajo, con un punto rojo, 7 s y se cierra tocándolo; ya no hay `alert()` nativos, que frenaban la pantalla y las pruebas automáticas (`avisarError` en `lib/avisos.ts`, desde 1.22). Desde 1.22 tampoco hay `confirm()` ni `prompt()`: confirmar (cerrar o abrir una lista, sacar a un miembro, borrar un gasto o un pago de deuda, restaurar un respaldo) y pedir un texto (nombres de listas, métodos, categorías y grupos, tu nombre, el link para unirte, cuánto se pagó de una deuda) usan el modal de la app, con `await confirmar({...})` y `await pedirTexto({...})` de `lib/dialogos.ts`; lo dibuja `<Dialogos />` una sola vez en App. Las acciones destructivas llevan el botón en rojo; Escape o tocar afuera cancela. La regla `no-alert` de oxlint impide volver a usar los nativos. Desde 1.22.1 **todos** los diálogos van por ahí (también renombrar, borrar o salir de una lista o sección y crear secciones y subsecciones; `Modal` solo lo usa `<Dialogos />`), y todos los avisos salen de `avisar` / `avisarError` / `accion` de `lib/avisos.ts`, sin la prop `onAviso` (Ajustes solo recibe `onRespaldo`, para volver a mirar si hace falta recordar el respaldo).
5. **Tareas** (desde 1.20): ver "Tareas" más abajo.
6. **Conversor de moneda** (desde 1.21, provisorio: se va con la calculadora): la tecla "$⇄" a la izquierda del = alterna con la calculadora. En lugar del resultado, una sola línea: [monto 🇦🇷] ≈ [convertido 🇧🇷] (desde 1.21.1). La moneda es solo una bandera chica dibujada en SVG (`Bandera.tsx`, porque los emojis de bandera no se ven en Windows) adentro del recuadro del monto; tocarla abre las tres banderas debajo, y cualquier tecla la cierra. Las mismas banderas en Ajustes → Cotizaciones. El teclado escribe en el campo marcado (admite cuentas: 500+200); tocar el otro campo pasa a escribir ahí y convierte al revés. Pesos, reales, dólares y las agregadas en Ajustes (desde 1.30); todo pasa por el dólar con las cotizaciones de Ajustes → Cotizaciones (se guardan como cuántos dólares vale 1 unidad, pero desde 1.23 se escriben como se piensa acá: "1 US$ = [1.450] ARS", en letra grande y con puntos de miles mientras escribís, y debajo va la cuenta al revés, 1 ARS = 0,0006897 US$; el campo acepta 1.450, 1450 o 1450,5). Montos con dos decimales, o cuatro cifras si es menos de uno. Lo escrito y las monedas elegidas se recuerdan mientras la app está abierta.
7. **Calculadora**: botón al lado del engranaje (lo vuelve a tocar o tocar afuera la cierra), abre una hoja apoyada sobre las pestañas, sin título ni ✕, con + − × ÷ %, ( ), coma, C, ⌫ e =. Por dentro la cuenta usa punto, pero en pantalla se ve coma decimal como en el resto de la app (desde 1.23; el punto y la coma del teclado físico escriben lo mismo). Se evalúa con un parser propio (sin `eval`); los paréntesis sin cerrar se cierran solos y `200 + 10%` da 220. Debajo de la cuenta se ve el resultado parcial. Sin historial: recuerda solo la última cuenta mientras la app está abierta (desde 1.17.1). Funciona también con el teclado físico (desde 1.17).

## Aviso de abajo y Deshacer (desde 1.31)

- Lo que se puede deshacer **no pregunta**: se hace y abajo aparece el aviso con lo que pasó y **Deshacer**. Sin modales de "¿Borrar…?" para borrar un gasto, un pago de deuda, una categoría, un medio de pago, un grupo, un ítem, una tarea, una etiqueta ("Borraste la etiqueta "Brasil" de 3 movimientos", `borrarEtiqueta` en `lib/etiquetas.ts` devuelve cómo deshacerlo), quitar una moneda agregada o sacar a un miembro de una lista (`devolverMiembro` lo vuelve a agregar con su nombre; los permisos no se habían borrado).
- El aviso con Deshacer lleva a la izquierda un **círculo que se vacía** en los 6 s que dura (aro SVG con `stroke-dashoffset` animado; arranca de nuevo con cada aviso). Todos los avisos tienen una **cruz** para cerrarlos y se **deslizan** hacia un costado para sacarlos (más de 80 px; menos, vuelven a su lugar). Los errores siguen en rojo, 7 s, y también se cierran tocándolos (`app/Avisos.tsx`).
- Siguen con diálogo las decisiones que no son deshacer algo: descartar lo escrito en el formulario, cerrar una lista (no se puede reabrir), empezar una lista nueva con los pendientes, "¿Borrar también el gasto?" al volver un ítem a pendiente, restaurar un respaldo y si un cambio de factura va también a las cuotas siguientes.

## Respaldo

- Exportar / importar JSON (restaura todo).
- En Ajustes son tres botones ícono a la derecha del título "Respaldo" (desde 1.20.2): exportar (una caja de cartón abierta con la flecha que sale por la boca hacia arriba a la derecha), CSV (una hoja con la punta doblada, las siglas y la misma flecha) e importar (la caja con la flecha que entra desde arriba a la izquierda). El nombre lo lee el lector de pantalla y aparece al pasar el mouse.
- Exportar CSV.
- Aviso si pasaron > 7 días sin respaldo. Si nunca hubo uno, se cuenta desde el primer movimiento cargado (desde 1.22.3; antes avisaba a los minutos de empezar).
- `navigator.storage.persist()` al iniciar.

## Montos

Enteros en centavos. Se muestran con `Intl` `es-AR` ($ 1.234,56).

## Compra y "Pagar"

- Desde 1.8.3 **todo gasto nuevo** es parte de la compra en curso (con o sin lugar): guardar nunca la cierra; el lugar se repite y los gastos quedan agrupados. Si cambia el lugar, empieza otra compra.
- El formulario de alta no pide método de pago, cuotas, pagador ni "Mi parte": hasta pagar, el gasto queda con el último pagador y "Todo".
- Mientras hay una compra abierta aparece **"Pagar $total"** al lado del +. Abre el ticket como formulario: **método de pago + cuotas, pagador, Mi parte y Compartido con**, una vez para todos los gastos, y se cierra la compra.
- **Interés de las cuotas** (desde 1.33): con 2 cuotas o más, Pagar ofrece **Total financiado** y **Valor de cada cuota**; se escribe uno y se calcula el otro, y abajo dice "6 cuotas de $ 165.000,00 · interés 16,5% ($ 140.000,00)". Vacíos, las cuotas van sin interés. El interés se reparte entre los productos según lo que vale cada uno (centavos sueltos al último): cada gasto guarda el total financiado en `totalCent` y el del ticket en `cuotas.precioContadoCent` (`conInteres` en `lib/cuotas.ts`). El ticket muestra los precios sin interés; tu parte, las deudas y el aviso usan lo financiado. Volver a una cuota (o a efectivo) devuelve el precio de contado. Solo con una moneda en el ticket.
- Tampoco aparecen al **editar** un gasto: se corrigen para toda la compra tocando su **Total** en Movimientos, que abre el mismo formulario de Pagar ("Guardar cambios").
- En Movimientos cada compra, terminada o en curso, tiene su propio **Total** al pie con el método, las cuotas, quién pagó y tu parte. Un gasto sin compra (datos viejos) cuenta como compra de un ítem.
- Si no se paga, la compra se cierra sola tras 2 h sin actividad.
- ~~Un gasto sin lugar (Netflix, nafta) se guarda directo~~: reemplazado en 1.8.3, también pasa por Pagar.
- Formulario nuevo: Guardar y agregar otro / Guardar (o Guardar y pagar, si empieza una compra; desde 1.23). Editando: Guardar cambios. Desde la lista: Guardar (+ "Ya comprado, sin gasto" y, en chiquito al final, quién agregó el ítem). En todos, la X de arriba cierra sin guardar.

## Medios de pago, monedas y etiquetas (desde 1.27)

- **Medios de pago con tipo** (`MetodoPago.tipo`: efectivo, billetera, débito, crédito, transferencia) y, las tarjetas, **titular** (`titularId`, una persona; sin dato, vos). Los métodos viejos sin tipo lo deducen del nombre (`tipoDe` en `lib/metodos.ts`). Se editan en Ajustes > Medios de pago con una hoja (`HojaMetodo.tsx`: nombre, tipo, "De quién es la tarjeta" con Otra persona…), que también abre "+ Nuevo…" en Pagar. Se ordenan por tipo.
- Las instalaciones nuevas arrancan con Efectivo, Mercado Pago, Personal Pay, Arq, Débito, Crédito y Transferencia; a las que ya existían se les suman las billeteras una sola vez (`sumarBilleteras`, ajuste `billeteras`).
- **Pagar**: las cuotas aparecen solo con tarjeta de crédito (o si la compra ya las tenía sin método). Al elegir la tarjeta de otra persona, el pagador pasa a ser esa persona ("Le debés…"); al cambiar a otro método vuelve a vos. En la lista el método se ve "Visa Galicia (Ana)" y, si pagó el titular, no se repite "pagó Ana".
- **Monedas**: `Moneda` suma `BRL`. "Usar otras monedas" muestra chips Dólares / Reales (ajuste `monedas`; el peso siempre está) y el formulario ofrece solo las activas (`datos.monedas`) con una **bandera chica dentro del monto**, como en el conversor de la calculadora (`MenuMoneda.tsx`, compartido): tocándola se abren las otras monedas. Un gasto nuevo arranca en la moneda del último cargado, si sigue activa. `simbolo()` da $, US$, R$; el real se formatea con símbolo corto. Las reglas de las listas aceptan BRL. El cambio de moneda elige Dólares / Reales y dice "Venta de reales", "1 R$ = $ 276,92".
- **Cualquier otra moneda** (desde 1.30, para viajes): en "Usar otras monedas", el chip **+ Otra moneda** abre una hoja con un buscador entre todas las monedas que conoce el teléfono (`Intl.supportedValuesOf('currency')`, por nombre o código: "sol", "EUR"). Al elegirla queda guardada (ajuste `monedasExtra`), activa para cargar, en el conversor de la calculadora y en Cotizaciones, y se trae su **cotización oficial de hoy** de una API gratis y sin clave (currency-api de fawazahmed0 por jsDelivr, con un respaldo en pages.dev; solo se pide la tabla del dólar, no se manda nada del usuario). Sin internet se agrega igual y se avisa que hay que cargar la cotización a mano. `Moneda` pasa a ser un código ISO cualquiera (`string`); nombres ("Soles peruanos") y signos salen de Intl (`lib/monedas.ts`): el signo corto si lo hay (€, £, ₹), o el código si el signo es un "$" que se confunde con el peso (CLP, MXN) o no hay (PEN). Siempre dos decimales, aunque la moneda no use centavos (el yen). Sin bandera dibujada, la moneda se ve como un cartelito con su código. En Cotizaciones cada fila tiene **↻** para traer la oficial de hoy (también el peso, si se quiere) y las agregadas un **Quitar** (pide confirmar; lo ya anotado en esa moneda queda). Las reglas de las listas aceptan cualquier código de tres letras mayúsculas.
- **Etiquetas** (`Movimiento.etiquetas`, texto libre, sin distinguir mayúsculas ni acentos): campo con chips debajo de la categoría (`CampoEtiquetas.tsx`; Enter o coma agrega, sugiere las existentes con el foco; el "#" de adelante se saca aunque haya espacios antes, desde 1.27.1). Las creadas sin usar se guardan en el ajuste `etiquetas`; renombrar o borrar en Ajustes cambia todos los movimientos (`cambiarEtiqueta`). La **fija** (ajuste `etiquetaFija`, chinche en Ajustes o en el Resumen de la etiqueta) entra sola en cada gasto nuevo; arriba de Movimientos un aviso "Brasil se pone en cada gasto nuevo ✕". Se ven como chips chicos en cada renglón, se buscan por texto y por chip "#Brasil", y van al CSV.
- Las etiquetas van en el mismo renglón que la categoría (en un ingreso, que ya lleva el medio de cobro, abajo).
- **Fechas DD/MM/AA en toda la app** (`fmtFecha`, `fmtDiaSemana` y `fmtHora` en `lib/fecha.ts`): "vence 18/11/26", "vie 20/11/26", el CSV y la versión en Ajustes. Los campos de fecha son propios (`CampoFecha.tsx`): el texto "17/11/26 1:08am" pegado al ícono del calendario y, encima, el input del teléfono invisible que abre el selector (el del sistema muestra el formato que quiere). Los títulos de cada día siguen escritos ("Martes, 17 de noviembre").
- **Resumen por etiqueta** (`ResumenEtiqueta.tsx`): chips Por mes / #etiqueta. Todo lo que la lleva, sin importar el mes: cantidad y fechas, gastos (tu parte, cuotas enteras) por moneda y categoría, total en pesos con las cotizaciones y saldos solo de esos gastos (el pago que se anota desde ahí lleva la etiqueta). Siguen contando en el resumen de cada mes.

## Cambio de moneda (desde 1.25)

- Con **Usar otras monedas** encendido, el formulario de un gasto o ingreso nuevo muestra arriba el enlace "¿Vendiste o compraste dólares? Cargá un cambio de moneda", que abre una hoja (`HojaCambio.tsx`).
- La hoja: **Vendí dólares / Compré dólares**, cuánto salió ("Vendí US$ 500" o "Pagué $"), cuánto entró ("Recibí"), dónde (banco, cueva) y fecha. Lo recibido se propone con la cotización de Ajustes hasta que lo escribas; debajo se ve la cotización que resulta, "1 US$ = $1.450".
- Se guarda como movimiento `tipo: 'cambio'`: `moneda` y `totalCent` son lo que salió y `cambio: { moneda, totalCent }` lo que entró. No es gasto ni ingreso, así la venta de dólares no se cuenta dos veces.
- En Movimientos es un renglón suelto: "Venta de dólares", "1 US$ = $1.450, Banco", y el monto "US$ 500 → $725.000". Tocarlo abre la hoja para corregirlo o borrarlo.

## Facturas por pagar (desde 1.24)

- En el formulario de un gasto nuevo (no desde la lista ni corrigiendo) hay un interruptor **"Factura por pagar"** con la cantidad de **cuotas** al lado (1 a 60). Encendido:
  - la fecha pasa a ser **Vence** (solo día, sin "Ahora");
  - la nota dice qué se va a cargar: "Se carga una por mes, del 16/11/2026 al 16/1/2027, cada una de $20.000";
  - el único botón es **Guardar factura** (no entra en la compra en curso ni ofrece "agregar otro").
- Se guarda **un gasto por cuota**, uno por mes con el mismo día de vencimiento (si el mes es más corto, el último día: `sumarMeses` en `lib/calculos.ts`). Cada uno es su propia compra, con `porPagar: true` y `factura: { serieId, cuota, de }`; `fecha` es el vencimiento. Pagador: vos; tu parte: todo.
- Cuentan en Gastos y en Resumen en el mes en que vencen, pagadas o no. Resumen agrega "Facturas por pagar este mes: $X".
- En Movimientos van en el día del vencimiento: en lugar de la hora dicen "vence 16/11" (o "venció 10/11" si pasó sin pagar), y al pie **"Por pagar, cuota 1 de 3"**, en azul; vencidas, en rojo. Tocar el Total abre **Pagar** (método, cuotas de tarjeta, pagador, tu parte) con "Confirmar pago"; al confirmar deja de estar por pagar ("Factura pagada: $41.000 con Débito"). Pagada, el pie muestra el método y "cuota 1 de 3".
- **Campanita**: avisa cada factura por pagar que venció o vence en los próximos 3 días ("Plan AFIP vence el lunes 16: $20.000. **Pagar**"). Pagar abre la hoja de pago; la ✕ la descarta hasta cerrar la app.
- **Nº de factura** (desde 1.28): campo opcional "Nº de factura" (texto libre, `nroFactura`) al cargar una factura y al editar una cuota; la etiqueta queda a la izquierda para que se entienda con el campo escrito. Se copia a todas las cuotas al crearlas, se ve al pie ("Por pagar, cuota 1 de 3, Nº 0001-55"), lo encuentra la lupa y sale en el CSV (columna "Nº factura"). Solo en facturas, no en cualquier gasto.
- **Editar una cuota** (la nota del formulario dice "Factura, cuota 2 de 3, por pagar"). Desde 1.28, si quedan cuotas después y cambiaste algo que se puede copiar, al guardar pregunta **"¿Cambiar también las cuotas que siguen?"** ("Las cuotas 3 a 6 de 6") con **Solo esta** / **Esta y las siguientes**. Las anteriores no se tocan. A las siguientes **solo les llega lo que cambió** (producto, marca, comentario, categoría, cantidad, precio, promo, total, moneda, lugar, etiquetas, nº de factura), así no se pisa lo que se había corregido a mano en otra cuota; si cambió el total se recalcula tu parte de cada una, y si cambió el vencimiento cada una pasa al mismo día de su mes (`copiarASiguientes` en `lib/facturas.ts`). Método, pagador, tu parte y si está pagada son de cada cuota y no se copian. Cada una guarda su historial. Aviso: "Factura cambiada: 3 cuotas". Borrar sigue siendo de a una.

## Listas de compras compartidas

- Pestaña **Listas**. Firestore (proyecto `billis-juale86`, `southamerica-east1`) + inicio de sesión con **Google** (solo para las listas; los gastos siguen locales).
- **Varias listas**: la pestaña abre la última usada; el nombre con ▾ abre el menú (cambiar de lista, nueva, unirse con link, miembros, cerradas, cerrar sesión). Desde 1.35.0 también hay un **+ flotante** abajo a la derecha, sobre el Total, que crea una lista nueva (en el lugar del + de Movimientos; si está "Pagar", queda a su izquierda).
- **Compartir** por link; quien lo abre **pide unirse** y el dueño lo **aprueba** (insignia con la cantidad de pedidos). Desde 1.32, al lado de Aceptar y Rechazar está **Solo ver**: entra sin ningún permiso (`SIN_PERMISOS` en `permisos.{uid}`), solo mira; el dueño se los da después con los chips de Miembros.
- Permisos: el **dueño** puede todo: renombra, cierra, borra, aprueba, saca miembros y **da permisos** a cada miembro con un toque en el menú (chips Agregar / Comprar / Editar, desde 1.16). Un miembro recién aceptado solo puede **agregar** (y corregir o quitar lo que agregó); **Comprar** permite marcar comprado y volver a pendiente; **Editar**, corregir, mover y quitar cualquier ítem. Todos ven, buscan y filtran, y pueden salir. Las listas viejas sin permisos guardados valen como estándar. Reglas en `firestore.rules` (probadas con emulador).
- El **círculo** a la izquierda de un pendiente (como en Tareas) lo compra: abre el formulario de gasto completo con nombre, marca, cantidad y último precio (hasta 1.34 esto lo hacía tocar el renglón). Sin permiso de comprar o con la lista cerrada, el círculo se ve apagado. Solo al **guardar** pasa a Comprados (con monto y quién lo compró) y se vuelve a la lista. "Ya comprado, sin gasto" lo marca sin monto.
- Comprados: tocar ofrece **Volver a pendientes** (si hay gasto propio pregunta si borrarlo) y **Ver gasto**. Desde 1.35.0 el título **Comprados (N)** se pliega y despliega (▸/▾) y arranca plegado, para que no estorbe mientras se busca lo que falta. Desde 1.35 **Buscar y filtrar alcanza también a los comprados**: con un filtro puesto, los que coinciden se muestran desplegados (se pueden plegar mientras dure el filtro).
- Gasto ↔ ítem sincronizados: editar el gasto actualiza el monto; borrarlo devuelve el ítem a pendientes (Deshacer lo restaura).
- **Total gastado** por moneda (suma de montos de comprados), **fijo abajo** sobre las pestañas: la lista se desplaza por detrás (desde 1.13). ~~Estimado de lo pendiente con tus últimos precios~~: quitado en 1.11.
- **Cerrar lista** (dueño): enlace al lado del Total. Queda archivada en "Cerradas"; ofrece abrir una nueva con los pendientes, los mismos miembros y sus permisos.
- La lista también **se cierra al pagar**: cuando el dueño confirma el pago de una compra con ítems de esa lista (desde 1.16). No se cierra sola por cambiar el día.
- **Otro día, otra lista**: si la lista tiene compras de un día anterior, al dueño se le pregunta una vez por día si quiere empezar una lista nueva con los pendientes (desde 1.16). Se puede seguir con la misma, por ejemplo si la compra dura varios días.
- **Cerrada**, solo el dueño puede **corregir** nombre, cantidad, marca y grupo de los ítems (tocando el pendiente, o el lápiz en los comprados); no se agrega, compra ni quita. Los demás solo la ven (desde 1.16).

### Agregar, corregir y quitar (desde 1.10)

- Arriba, siempre visibles, dos campos: **Agregar a la lista** y **Buscar y filtrar**. Tocar uno despliega debajo su formulario (Cant, Marca, Grupo y botones) o sus filtros. Desde 1.35.0 quedan **fijos arriba** (sticky, con el formulario abierto incluido): la lista se desplaza por detrás.
- **Agregar** pone el ítem arriba de todo. **Agregar y comprar** además abre el gasto ya cargado, por si encontrás en el súper algo que no estaba anotado; si se cancela, queda pendiente.
- Cada ítem ocupa un renglón: producto, marca y cantidad pegados a la izquierda (`x2` si es un número; desde 1.17.3), igual en pendientes, comprados y Movimientos; debajo queda el resto del detalle ("compró Ana", cuotas, pagador). El chip de grupo toma el ancho del nombre más largo, así todos miden igual, con el nombre a la izquierda y la ▾ pegada a la derecha; lápiz y ✕ son un poco más grandes sin agrandar el renglón (desde 1.17.2). Quién lo agregó no se muestra en la lista: queda guardado y aparece al comprarlo (desde 1.11).
- **Tocar un pendiente** (desde 1.35.0; antes, el lápiz al lado de la ✕, que se quitó de los pendientes) abre el **mismo formulario de agregar**, fijo arriba, con los datos del ítem (producto, cantidad, marca y grupo) para corregir cualquiera; los botones pasan a ser **Guardar** y **Cancelar**. El ítem no cambia de lugar. Si no tenía grupo, se propone con el nombre corregido (desde 1.13.1; en 1.13.0 corregía solo el nombre).
- **✕ quita** el ítem y muestra un aviso con **Deshacer**, que lo restaura igual (posición, grupo, quién lo agregó) (desde 1.12).

### Orden (desde 1.9)

- **Manual**: lo último agregado primero; se mueve arrastrando la manija ≡ (campo `orden`, fraccionario entre vecinos; los ítems viejos usan `creadoEn`).
- **Alfabético** y **Por grupos** (grupos en el orden del recorrido del súper, cada uno con su título discreto y sin conteo; adentro, alfabético). En grupos los ítems van más juntos y los grupos un poco más separados (desde 1.13).
- Un botón en la cabecera **alterna** los tres con cada toque y muestra el actual: mano, `A..Z` o cuatro cuadraditos; un aviso confirma el cambio (desde 1.10.1). El orden se guarda **por teléfono**.
- Lo recién agregado queda arriba de todo hasta que se vuelve a elegir un orden (vive en memoria; sobrevive a abrir el formulario de gasto). Desde 1.29 va sin los títulos "Recién agregados" y "Pendientes" (en "Por grupos" siguen los títulos de cada grupo). También desde 1.29 lo último de la lista termina pegado al Total fijo, sin el espacio que se dejaba para los botones flotantes (si está "Pagar", se deja solo su lugar).

### Grupos de compra (desde 1.10)

- Vienen Almacén, Bebidas, Frescos, Carnicería, Verdulería, Congelados, Mascotas, Limpieza y Herramientas (`src/lib/grupos.ts`).
- Menú de listas (desde 1.17.3): el contenido de cada sección (Tus listas, Miembros, Cerradas) va más adentro que su título, y los permisos de cada miembro quedan a la derecha de su nombre.
- Desde 1.14 se **editan en Ajustes** (renombrar, borrar, agregar, con Deshacer). Se guardan en este teléfono (`gruposCompra` en ajustes; mientras no se tocan, valen los de la app). Los ítems guardan el id del grupo: renombrar no los mueve; si se borra un grupo, sus ítems se ven en "Sin grupo" y el diccionario deja de proponerlo. Un grupo agregado se ve "Sin grupo" en los teléfonos que no lo tienen. Desde 1.29 el **orden** se cambia en Ajustes; es el orden de "Por grupos" en la lista. Desde 1.36 se **arrastra la manija ≡** de la izquierda de cada grupo, como los ítems de la lista en orden manual (antes, flechas ↑ ↓; la manija es `components/Manija.tsx`, compartida).
- En el campo **Agregar a la lista**, la tecla del teclado es "Siguiente": pasa a Cant, de ahí a Marca, y en Marca "Listo" agrega (desde 1.18.3).
- Se **adivinan** por palabras del nombre (gana la coincidencia más larga: "leche en polvo" → Almacén, "leche" → Frescos). Antes que el diccionario, se usa lo elegido a mano en este teléfono (`gruposLista` en ajustes) y lo que ya tiene la lista para ese nombre.
- Sin adivinanza, el campo Grupo aparece **resaltado** pero es opcional. Cada pendiente tiene un **chip** con su grupo que se toca para corregirlo, y se recuerda.
- Caché persistente: funciona sin señal y sincroniza al volver.
- Desarrollo con emuladores: `VITE_EMULADORES=1` + `npx firebase-tools emulators:start --only auth,firestore` (requiere Java 21).

### Corrección de lo que compró otro (desde 1.20)

- El dueño corrige lo que compró otro miembro con el **formulario de gasto completo** (producto, marca, cantidad, precio, fecha, promo, categoría, lugar y comentario; la ubicación no viaja): en la lista con el lápiz o tocando el comprado, y en Movimientos tocando el renglón gris. Reemplaza la hoja chica de 1.19.1.
- Al comprar, el ítem guarda lo cargado en el gasto (`gasto`, con la categoría por nombre). En la primera corrección se guarda lo que había cargado quien lo compró (`original`): los cambios siguientes se muestran siempre contra eso.
- Debajo de cada campo cambiado: "Precio que cargó Ana: $ 18.900,00". Al pie, quién lo cargó y cuándo, quién lo corrigió y cuándo, y la lista de cambios (antes tachado, después).
- El teléfono de quien compró aplica la corrección a su gasto al abrir Movimientos en ese mes (si la categoría no existe, la crea) y lo marca "corrigió Juan". Si cambió el precio, las cuotas pierden el interés.
- Las reglas solo dejan corregir al dueño, con la lista abierta o cerrada, y nadie más puede escribir `original` ni `corregidoPor`.

### Historial de cada movimiento (desde 1.20)

- Al editar un movimiento propio se guarda lo primero que se cargó (`historial.original`), quién hizo el último cambio y cuándo. Abrirlo muestra "Lo cargaste vos el…", "Lo modificaste vos el…" y qué cambió. Los cambios de pago (Pagar) no cuentan.

## Tareas (desde 1.20)

- Pestaña propia. Para que entre en la barra, **Resumen pasó a ser un ícono** (barras), junto a la calculadora y Ajustes.
- Arriba, **Todo** y cada **sección** como chips (con la cantidad pendiente y la insignia de pedidos para unirse). Desde 1.21.2, con la sección elegida, el botón ⋯ también lleva abajo a la derecha un punto rojo si hay pedidos (`.aviso-menu`, sin contar cuántos), porque se aceptan desde ese menú. Cada sección es una lista de Firestore con `tipo: 'tareas'`: se comparte por link (`?tareas=`), se aprueba a quien pide unirse y se dan permisos igual que en las de compras ("Tildar" en vez de "Comprar"; por defecto cada miembro agrega y tilda). Sin otros miembros, la ve solo quien la creó (igual hace falta iniciar sesión con Google).
- **Subsecciones** en el documento de la sección; las crea, renombra y borra el dueño (desde el menú ⋯ o con "+ Nueva…" al agregar). Borrar una deja sus tareas "Sin subsección".
- Cada tarea: texto, responsable (un miembro), fecha límite (`AAAA-MM-DD`), nota, subsección, quién la agregó y quién la hizo y cuándo. Pendientes ordenadas por fecha límite y después por orden de carga; las hechas, abajo y plegadas. Desde 1.26, la **última agregada va arriba** (`masNuevaPrimero`), sin importar la fecha.
- Agregar: el campo "Nueva tarea" y, a la derecha, un botón con flecha que despliega sección (en Todo), subsección, responsable y fecha límite; plegado, un punto avisa que hay algo elegido. Enter agrega (desde 1.20.3).
- Tocar una tarea abre su hoja para corregirla o borrarla (con Deshacer); tildarla también ofrece Deshacer.
- **Conclusión (desde 1.26):** al tildar se abre un diálogo "Hecha: …" con un campo opcional (vacío vale; Cancelar la deja pendiente). Se guarda en `conclusion` y se ve en la fila de Hechas. En la hoja la corrige quien la hizo (regla aparte que solo cambia `conclusion`) o quien puede editarla. Destildar la conserva y al volver a tildar viene escrita.
- **Orden de la barra (desde 1.26):** en el menú ⋯, ‹ y › corren la sección un lugar. Se guarda por teléfono en el ajuste `ordenSecciones`; las secciones nuevas van al final.
- **Al volver del fondo (desde 1.26):** `useAlVolver` vuelve a abrir las suscripciones de secciones, tareas e ítems si la app estuvo más de 20 s en segundo plano, porque Android congela la pestaña y la conexión en vivo puede quedar muda. Los reintentos por rechazo se cuentan de nuevo con cada cambio de secciones o vuelta.

## Búsqueda

- Lupa en Movimientos: texto en descripción, marca, comentario, lugar y etiquetas; chips Gastos / Ingresos / Pagó otro / #etiqueta / Categoría; resumen "N resultados en el último año, gastaste $X (tu parte)". Desde 1.25 no busca solo en el mes visible: debajo del campo hay un selector **Este mes / 3 meses / Un año / Todo**, por defecto **Un año** (los últimos 12 meses contando el actual, más lo que venga, como las facturas futuras). "Este mes" es el mes que se está viendo. Sin texto ni chips la pantalla sigue mostrando solo el mes; el período no cuenta como filtro y "Quitar todos" lo vuelve a Un año. Los días de otros años muestran el año (`enPeriodo` y `PERIODOS` en `lib/filtrosMov.ts`).
- **Testigo**: los filtros siguen aplicados al cerrar la lupa; la lupa muestra un punto y los chips "Filtrando … ✕" quedan visibles.
- En la lista no hay lupa (desde 1.10): el campo **Buscar y filtrar** está siempre a la vista y busca en los pendientes y, desde 1.35, también en los comprados (desplegados, debajo); hasta 1.34 buscaba solo en los pendientes y escondía lo comprado. Chips **"Agregado por …"** para cada miembro de la lista (filtra por uid). Al comprar un ítem y volver, el texto de búsqueda queda vacío (desde 1.12). Sin contador "N de M pendientes"; si nada coincide (ni pendiente ni comprado) dice "No hay coincidencias en la lista" (desde 1.18.3).

## Tests (desde 1.27.1)

- Vitest para la lógica de `src/lib` y `src/db` (`npm test`), con la base local en memoria (`fake-indexeddb`). Criterios, qué cubre cada archivo y los tests que faltan (pantallas con Vitest Browser Mode y recorridos con Playwright, para más adelante) en [`TESTS.md`](TESTS.md).
- Nada de Firebase en los tests; tampoco se prueban los archivos triviales.

## Apariencia

Estilo "libreta prolija" (desde 1.20): esquinas suaves (10 px en controles, 14 en avisos, 20 en hojas), rayas finas en vez de las negras gruesas, sombra suave solo en lo que flota (Pagar, +, avisos, modales), íconos sobre un fondo tenue sin recuadro, Pagar en tinta para no competir con el rojo de los gastos, textos en Barlow y montos en Barlow semicondensada. En oscuro los botones principales son azul sólido con letra blanca.

Ajustes → Apariencia: Automático (sigue al sistema) / Claro / Oscuro. Se guarda por dispositivo. La barra de arriba toma el color del fondo de la app (`theme-color` en la página: #f5f6f4 en claro, #14161b en oscuro) y lo sigue si cambia el tema. La barra de botones de Android abajo, en cambio, usa el color fijo del manifest (no admite claro/oscuro): va #14161b, el fondo oscuro (desde 1.19.1).

Ícono (desde 1.19.2): un billete verde con alas que se va volando, mira hacia atrás guiñando un ojo y saluda con la manito; las estelas azules quedan del lado al que saluda. Fondo oscuro del tema (#14161b), solo el dibujo, sin texto; se dibuja en `public/logo.svg` y los PNG salen de `npx pwa-assets-generator`.

## Fuera de v1 (el modelo lo admite)

Gastos recurrentes sin fin, gráficos y sincronización de gastos entre teléfonos (explicados en "Pendientes para charlar"). Descartado (2026-12-09): día de cierre de tarjeta (`MetodoPago.diaCierre` queda sin uso).

## Decidido, para hacer (2026-12-09)

Hecho en 1.28: número de factura opcional y editar las cuotas que siguen de una factura (ver "Facturas por pagar"). Hecho en 1.29: orden de los grupos desde Ajustes (ver "Grupos de compra") y precios anteriores de un producto en el formulario (ver "Formulario de gasto"). Hecho en 1.30: agregar cualquier moneda con su cotización de hoy (ver "Medios de pago, monedas y etiquetas"). Hecho en 1.32: **Solo ver** al aprobar (ver "Listas de compras compartidas") y **cuotas en cualquier moneda** (ver "Formulario de gasto"). Hecho en 1.33: **interés al pagar en cuotas** (ver "Compra y Pagar"). Hecho en 1.34: **donaciones** con Cafecito, un botón "☕ Invitar un cafecito" al pie de Ajustes, arriba de la versión (`.donar`), que abre cafecito.app/juale6125 en otra pestaña. Sin alias en el código (mostraría nombre y CUIT) ni anuncios.

No queda nada decidido sin hacer: lo que sigue sale de "Pendientes para charlar".

## Pendientes para charlar

- **Gastos vinculados a una lista.** Al comprar un ítem de una lista compartida, tu gasto queda unido a ese ítem (`listaItem`): si cambiás el precio del gasto cambia en la lista, y si lo borrás el ítem vuelve a pendientes. Si el dueño te saca de la lista o la borra, hoy el gasto queda en tus movimientos y la unión se ignora sin aviso. Falta decidir si alcanza o si el gasto debería decir algo como "era de la lista Súper, ya no tenés acceso". Recomendación: dejarlo así (no se pierde nada y casi no pasa).
- **Gráficos**: charlarlo más adelante.
- ¿Compartir los grupos con la lista en vez de por teléfono?
- **Gastos recurrentes sin fin**: hoy una factura pide cuántas cuotas son (1 a 60). Un recurrente no tendría final (alquiler, Netflix, gimnasio): la app crearía el de cada mes sola hasta darlo de baja.
- **Sincronización de gastos**: hoy los gastos viven solo en el teléfono (Dexie); solo listas y tareas van a Firebase. Para cambiar de teléfono o usar una tablet hay que exportar el respaldo e importarlo. Sincronizar sería guardarlos también en Firebase con la cuenta de Google, para verlos en cualquier dispositivo. Es el cambio más grande de la lista y los gastos dejan de estar solo en el teléfono.

Decidido no hacer por ahora: cambiar quién puede "Volver a pendientes" un ítem que compró otra persona (sigue: cualquiera con permiso de comprar); tickets con pesos y dólares mezclados en Pagar (un ticket es de una sola moneda).
