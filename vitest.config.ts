import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // Le second dossier est privé : il n'existe que sur le PC, jamais sur GitHub.
    include: ['src/**/*.test.{ts,tsx}', 'donnees-privees/**/*.test.ts'],
    reporters: ['verbose'],
  },
})
