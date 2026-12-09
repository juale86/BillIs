# Tests

```bash
npm test             # una vez (lo que hay que correr antes de subir)
npm run test:watch   # se repiten al guardar
```

GitHub Actions (`.github/workflows/deploy.yml`) también los corre en cada push a `main`, antes de compilar: si alguno falla, esa versión no se publica.

## Criterios

- **Pocos y claros.** Cada test prueba algo que se puede contar en una frase ("si el mes es más corto, va al último día") y su nombre es esa frase. Mientras menos tests, más fácil entender qué se prueba.
- **Sin tests para lo trivial**: íconos, constantes y archivos de pocas líneas sin lógica (`IconoLapiz`, `BotonCerrar`, `orden.ts`, `cantidad.ts`…).
- **Nada de Firebase**: `listaCompras.ts`, `tareas.ts` y las pantallas de listas y tareas no se prueban con Vitest. Las reglas de Firestore se prueban a mano con los emuladores (ver `CLAUDE.md`).
- Los tests van **al lado del archivo** que prueban (`money.ts` → `money.test.ts`).
- `src/test/fabricas.ts` arma movimientos, personas, métodos y categorías con lo mínimo (`mov({ totalCent: 1000 })`), fechas legibles (`dia(2026, 11, 15)`, mes de 1 a 12) y `vaciarBase()`.
- La base local corre en memoria con `fake-indexeddb` (`src/test/setup.ts`): cada archivo arranca con una base vacía.

## Qué se prueba (1.28.0: 120 tests)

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
| `sugerencias.ts` | Productos al inicio de palabra, lugares y marcas frecuentes, último precio, categoría sugerida |
| `grupos.ts` | Grupo por palabras (la más larga gana), "té" entero, lo aprendido primero, grupos borrados |
| `ubicacion.ts` | Lugar más cercano a menos de 150 m |
| `dialogos.ts` | Confirmar y pedir texto, uno por vez, cancelar al desmontar |
| `facturas.ts` | Cuotas que siguen de la misma factura; al editar una, a las siguientes solo les llega lo que cambió, tu parte se recalcula y el vencimiento se corre mes a mes |
| `historial.ts` | Qué campos cambiaron, historial al editar, comprados viejos, cómo se lee cada campo |

### Con la base local (Dexie)

| Archivo | Qué cubre |
|---|---|
| `db.ts` | Primera apertura, billeteras una sola vez, personas por nombre, ajustes |
| `sesion.ts` | Compra en curso: sigue, vence a las 2 h, Pagar la cierra, sin almacenamiento no rompe |
| `respaldo.ts` | JSON ida y vuelta, archivo ajeno rechazado, CSV para Excel, aviso de respaldo semanal |
| `etiquetas.ts` | Sin mayúsculas ni acentos, limpieza, renombrar y borrar en todos lados |
| `historial.ts` | `aplicarCorreccion`: la corrección del dueño llega a tu gasto, la categoría por nombre |

## Pendiente: pantallas, con Vitest Browser Mode

Para más adelante. Se van a escribir con **Vitest Browser Mode** (la pantalla en un navegador de verdad, no simulado). Solo las pantallas con lógica propia y sin Firebase:

**`FormMovimiento`**
- Con cantidad mayor que 1, el total grande aparece debajo y es precio × cantidad.
- Elegir una promo 3x2 sugiere cantidad 3 y muestra el ahorro.
- Escribir un producto ya comprado precarga su último precio y sugiere la categoría.
- "Factura por pagar" cambia la fecha a Vence, muestra la nota de cuotas y deja un solo botón.
- Si el gasto empieza una compra, el botón principal es "Guardar y pagar".
- Cerrar con algo escrito pide confirmar antes de descartar.
- La etiqueta fija viene puesta en un gasto nuevo.
- En modo corrección, debajo de cada campo cambiado se ve lo que había cargado la otra persona.

**`Pagar`**
- Las cuotas aparecen solo con tarjeta de crédito.
- Elegir la tarjeta de otra persona la pone de pagadora; volver a otro método la saca.
- "Mitad" calcula "Le debés" con el total de la compra.
- Confirmar el pago de una factura la deja pagada.

**`HojaCambio`**
- Propone lo recibido con la cotización de Ajustes hasta que se escribe, y muestra "1 US$ = $ …".

**`HojaMetodo`**
- "De quién es la tarjeta" aparece solo para débito y crédito.

**`Calculadora`**
- Las teclas arman la cuenta y el resultado se ve mientras se escribe; cerrar recuerda la última cuenta.
- El conversor muestra "500 🇦🇷 ≈ …" y tocando el de la derecha convierte al revés.

**`CampoEtiquetas`**
- Enter o coma agrega la etiqueta; si ya existe con otra forma ("brasil"), usa la existente.

**`Buscador` / `Movimientos`**
- Un chip aplicado pasa a la izquierda con ✕; el período por defecto es "Un año".
- Las compras anteriores aparecen plegadas, con su total; la última, abierta.

**`Resumen` / `Saldos` / `SelectorMes`**
- Comparación con el mes anterior ("+28% vs octubre") y barra roja al pasarse del presupuesto.
- Saldos aparece solo si hay deudas.
- Las flechas saltan solo entre meses con movimientos.

## Pendiente: recorridos con Playwright

Para después de las pantallas. Solo recorridos sin Firebase (los gastos son locales): cargar dos gastos → Pagar → ver el Total en Movimientos; factura en 3 cuotas → verla en los 3 meses; exportar e importar un respaldo.
