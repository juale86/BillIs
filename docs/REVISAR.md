# Archivos para revisar

Archivos de más de 300 líneas o difíciles de seguir. Se miran juntos antes de tocarlos; la idea es la misma que con `FormMovimiento`: primero tests de la pantalla (Vitest Browser Mode), después dividir.

| Archivo | Líneas | Por qué | Idea |
|---|---|---|---|
| `src/lib/listaCompras.ts` | 409 | Ya es solo Firebase (lo puro pasó a `listas.ts` en 1.28.1). Sigue largo por los hooks de suscripción | Opcional: hooks (`useItems`, `useCompradosDeOtros`, `useMisListas`) a `listasEnVivo.ts` |
