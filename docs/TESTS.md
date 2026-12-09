# Tests

```bash
npm test               # lógica y pantallas, una vez (lo que hay que correr antes de subir)
npm run test:watch     # se repiten al guardar
npm run test:reglas    # reglas de Firestore contra el emulador (Java 21)
npm run cobertura      # porcentaje cubierto; detalle en coverage/index.html
```

Hay tres grupos, cada uno con su entorno:

| Grupo | Archivos | Dónde corre |
|---|---|---|
| Lógica (`logica`) | `src/**/*.test.ts` | Node, con IndexedDB en memoria (`fake-indexeddb`) |
| Pantallas (`pantallas`) | `src/**/*.test.tsx` | Chromium de verdad con Vitest Browser Mode, 360×760 (la primera vez: `npx playwright install chromium`) |
| Reglas | `reglas/*.test.ts` | Node, contra el emulador de Firestore (`vitest.reglas.config.ts`) |

GitHub Actions (`.github/workflows/deploy.yml`) corre los tres en cada push a `main`, antes de compilar: si alguno falla, esa versión no se publica.

La cobertura usa `@vitest/coverage-v8`, que no está en `package.json`: `npm run cobertura` la instala sin guardarla (y el próximo `npm install` la saca). En 1.28.1: **32 % de todo `src`** (era 20 % en 1.28.0) y **66 % de `src/lib` + `src/db`** (era 62 %). Lo que falta es sobre todo pantallas y la parte de Firebase de `listaCompras.ts` y `tareas.ts`, que se cubre con los tests de reglas.

## Criterios

- **Pocos y claros.** Cada test prueba algo que se puede contar en una frase ("si el mes es más corto, va al último día") y su nombre es esa frase. Mientras menos tests, más fácil entender qué se prueba.
- **Sin tests para lo trivial**: íconos, constantes y archivos de pocas líneas sin lógica (`IconoLapiz`, `BotonCerrar`, `orden.ts`, `cantidad.ts`…).
- **Firebase solo en las reglas.** `listaCompras.ts`, `tareas.ts` y las pantallas de listas y tareas no se prueban con Vitest: hablan con Firestore. Lo que deciden (permisos, cómo se arma un ítem, la corrección del dueño) está en `listas.ts`, sin Firebase, y se prueba como el resto. Quién puede leer y escribir qué se prueba contra el emulador en `reglas/`.
- Los tests van **al lado del archivo** que prueban (`money.ts` → `money.test.ts`).
- `src/test/fabricas.ts` arma movimientos, personas, métodos y categorías con lo mínimo (`mov({ totalCent: 1000 })`), fechas legibles (`dia(2026, 11, 15)`, mes de 1 a 12) y `vaciarBase()`.
- La base local corre en memoria con `fake-indexeddb` (`src/test/setup.ts`): cada archivo arranca con una base vacía.

## Qué se prueba (1.31.0: 208 tests + 23 de reglas)

### Lógica pura

| Archivo | Qué cubre |
|---|---|
| `money.ts` | Formato $ / US$ / R$, leer montos escritos a mano, puntos de miles mientras se escribe |
| `calculos.ts` | `sumarMeses` (31/1 → 28/2), resumen del mes con tu parte, cuotas y cambios de moneda, saldos con personas |
| `promo.ts` | 3x2, 2ª al 70 %, porcentaje, total manual, mi parte |
| `fecha.ts` / `hora.ts` | DD/MM/AA, 1:05am, ida y vuelta con el input de fecha |
| `calculadora.ts` | Lo que corrige al teclear, precedencia, % de bolsillo (200 + 10% = 220), cómo se muestra el resultado |
| `conversor.ts` | Conversión por el dólar, cotizaciones guardadas, redondeo |
| `metodos.ts` | Tipo deducido del nombre, cuotas solo con crédito, tarjeta de otra persona, orden por tipo |
| `filtrosMov.ts` | Búsqueda sin acentos en todos los campos, chips, períodos |
| `listadoMovs.ts` | Qué se ve (mes o período), agrupado por día y compra, resumen del buscador por moneda, lo de otros a la compra más cercana sin repetir lo tuyo, total real y tu parte, lupa y orden por grupos de una compra |
| `sugerencias.ts` | Productos al inicio de palabra, lugares y marcas frecuentes, último precio, categoría sugerida |
| `precios.ts` | Las compras de un producto de la más nueva a la más vieja, sin el gasto que se edita; resumen en la moneda de la última: más barato, más caro y cuánto subió |
| `grupos.ts` | Grupo por palabras (la más larga gana), "té" entero, lo aprendido primero, grupos borrados |
| `ubicacion.ts` | Lugar más cercano a menos de 150 m |
| `dialogos.ts` | Confirmar y pedir texto, uno por vez, cancelar al desmontar |
| `armarMovimiento.ts` | La promo descuenta y dice el ahorro; editando con interés de cuotas el mismo precio conserva el total financiado; qué falta para guardar; un gasto nuevo entra en la compra en curso sin método, en otro lugar empieza otra; editando conserva compra, método, parte, lista y factura; un ingreso no lleva marca, promo ni compra |
| `facturas.ts` | Una cuota por mes, cada una por pagar y en su propia compra; cuotas que siguen de la misma factura; al editar una, a las siguientes solo les llega lo que cambió, tu parte se recalcula y el vencimiento se corre mes a mes |
| `historial.ts` | Qué campos cambiaron, historial al editar, comprados viejos, cómo se lee cada campo, lo cargado de vuelta a campos de un gasto |
| `listas.ts` | Permisos (dueño, miembro de compras o de tareas, los que da el dueño), link o código de la lista, ítem nuevo, comprar sin gasto, la corrección guarda lo original una sola vez, totales por moneda, búsqueda |

### Con la base local (Dexie)

| Archivo | Qué cubre |
|---|---|
| `db.ts` | Primera apertura, billeteras una sola vez, personas por nombre, ajustes |
| `sesion.ts` | Compra en curso: sigue, vence a las 2 h, Pagar la cierra, sin almacenamiento no rompe |
| `respaldo.ts` | JSON ida y vuelta, archivo ajeno rechazado, CSV para Excel, aviso de respaldo semanal |
| `etiquetas.ts` | Sin mayúsculas ni acentos, limpieza, renombrar y borrar en todos lados |
| `historial.ts` | `aplicarCorreccion`: la corrección del dueño llega a tu gasto, la categoría por nombre |

### Reglas de Firestore (`reglas/firestore.rules.test.ts`, contra el emulador)

| Tema | Qué cubre |
|---|---|
| Quién ve | Sin sesión, nada; alguien ajeno con el link ve el nombre de la lista pero no los ítems; un miembro ve todo |
| Unirse y salir | Pedir unirse solo a tu nombre, no meterse como miembro; solo el dueño aprueba; un miembro sale pero no saca a otro |
| Permisos | Un miembro no se da permisos; nadie crea una lista a nombre de otro; agregar a tu nombre; corregir y quitar lo tuyo y no lo ajeno; comprar pide "comprar"; con "editar" se corrige todo; un ítem no cambia de autor |
| Lista cerrada | Nadie agrega, solo el dueño corrige; no se reabre; solo el dueño la borra |
| Corrección del dueño | Con la lista cerrada también; sin guardar lo original no se puede; un miembro no inventa una corrección |
| Tareas | Se tilda a tu nombre y no al de otro; la conclusión la corrige quien la hizo; en una lista de compras no hay tareas |

Para comprobar que los tests sirven se rompieron dos reglas a propósito (ítems legibles por cualquiera con sesión, comprar sin `sinInventarCorreccion`) y fallaron los dos tests que correspondían.

### Pantallas (Vitest Browser Mode)

| Pantalla | Qué cubre |
|---|---|
| `App` | Arranca en el formulario de gasto y al cerrarlo quedan Movimientos y las pestañas; "Guardar y pagar" abre Pagar y al confirmar avisa lo pagado; borrar desde el formulario con Deshacer; comprar desde la lista abre el gasto con el ítem, al guardar lo tilda y al pagar cierra la lista; borrar un gasto de la lista lo vuelve a pendiente y Deshacer lo tilda; una factura que vence mañana aparece en Alertas y Pagar la abre; la calculadora se marca sola y otra pestaña la cierra. `listaCompras` son espías y la pantalla de listas un botón (`vi.mock`) |
| `FormMovimiento` | Cantidad: total = precio × cantidad; promo 3x2 sugiere 3 y muestra el ahorro; producto ya comprado trae precio y categoría; "Guardar y pagar" guarda y abre Pagar; sin precio avisa y no guarda; cerrar con algo escrito pide confirmar; factura en 3 cuotas por pagar con número; editar una cuota con "Solo esta" y con "Esta y las siguientes"; corregir lo de otro muestra lo que cargó y no toca tus gastos; la etiqueta fija viene puesta en un gasto nuevo; un producto ya comprado muestra sus precios anteriores |
| `Movimientos` | La última compra abierta y las anteriores plegadas con su total; el período arranca en "Un año", un filtro aplicado queda con ✕ y quitarlo vuelve a mostrar todo; "Otros" de gastos y de ingresos se distinguen en los chips; lo que compró otro miembro aparece en tu compra con quién lo compró y el pie separa "Total" de "Solo lo tuyo"; el dueño de la lista lo toca para corregirlo; la corrección del dueño se aplica a tu gasto; las flechas del mes saltan solo entre meses con movimientos. Lo de otros llega con `CompradosDeOtros` reemplazado por datos fijos (`vi.mock`), sin Firebase |
| `Pagar` | Las cuotas aparecen solo con tarjeta de crédito; la tarjeta de otra persona la pone de pagadora y volver a otro método la saca; "Mitad" con otro pagador calcula lo que le debés con el total y lo guarda en cada gasto; confirmar el pago de una factura la deja pagada |
| `Resumen` | Compara los gastos con el mes anterior ("+28% vs …") y la barra se pone roja al pasarse del presupuesto; Saldos aparece solo si alguien te debe o le debés |
| `HojaCambio` | Propone lo recibido con la cotización de Ajustes hasta que se escribe, muestra "1 US$ = $ …" y guarda el cambio |
| `HojaMetodo` | "De quién es la tarjeta" aparece solo para débito y crédito, y se guarda |
| `Calculadora` | Las teclas arman la cuenta con el resultado a la vista y cerrar recuerda la última; el conversor pasa de pesos a reales y tocando el de la derecha convierte al revés |
| `CampoEtiquetas` | Enter o coma agrega la etiqueta y, si ya existe con otra forma ("brasil"), usa la existente; ✕ la quita |
| `Ajustes` | Borrar una categoría no pide confirmar y Deshacer la devuelve; un grupo borrado vuelve a su lugar con Deshacer; una etiqueta nueva se renombra y se fija para los gastos nuevos; las flechas cambian el orden de los grupos. El aviso se toma con `registrarAvisos` |
| `VistaLista` | Por grupos cada pendiente bajo su grupo y lo comprado abajo con quién lo compró y el total; agregar propone el grupo y lo deja en "Recién agregados"; "Agregar y comprar" abre el gasto; el lápiz corrige nombre, cantidad y marca; quitar con ✕ y Deshacer; elegir el grupo desde el chip; buscar por quien agregó esconde lo comprado; volver a pendientes ofrece borrar el gasto y si no lo desvincula; permisos de un miembro común y lista cerrada. `listaCompras` se reemplaza por una lista en memoria (`vi.mock`), sin Firebase |

Ayudantes: `src/test/ConDatos.tsx` dibuja la pantalla con los datos reactivos y los diálogos; `baseNueva()` y `guardados()` están en `src/test/fabricas.ts`.

## Pendiente: recorridos con Playwright

Lo que sigue. Solo recorridos sin Firebase (los gastos son locales): cargar dos gastos → Pagar → ver el Total en Movimientos; factura en 3 cuotas → verla en los 3 meses; exportar e importar un respaldo.
