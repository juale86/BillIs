import react from '@vitejs/plugin-react'
import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

// Dos proyectos: la lógica (src/lib y src/db, *.test.ts, en Node con IndexedDB en memoria) y las
// pantallas (*.test.tsx, en un Chromium de verdad con el tamaño de un teléfono). Ver docs/TESTS.md.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'logica',
          include: ['src/**/*.test.ts'],
          setupFiles: ['src/test/setup.ts'],
        },
      },
      {
        plugins: [react()],
        // Lo que vite.config.ts define para Ajustes (versión y fecha de publicación).
        define: { __APP_VERSION__: '"test"', __APP_FECHA__: '"2026-01-01T00:00:00Z"' },
        test: {
          name: 'pantallas',
          include: ['src/**/*.test.tsx'],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: 'chromium', viewport: { width: 360, height: 760 } }],
          },
        },
      },
    ],
  },
})
