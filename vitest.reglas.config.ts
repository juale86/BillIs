import { defineConfig } from 'vitest/config'

// Reglas de Firestore contra el emulador. Se corren con `npm run test:reglas`, que lo levanta.
export default defineConfig({
  test: {
    include: ['reglas/**/*.test.ts'],
    testTimeout: 15000,
  },
})
