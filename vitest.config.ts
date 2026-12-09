import { defineConfig } from 'vitest/config'

// Tests de la lógica (src/lib y src/db). Las pantallas, más adelante, con Vitest Browser Mode (ver docs/TESTS.md).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    setupFiles: ['src/test/setup.ts'],
  },
})
