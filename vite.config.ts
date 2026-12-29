import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Nom du dépôt GitHub : le site sera servi sous /cran/.
  base: '/cran/',
  plugins: [react()],
  // Port fixe : le navigateur range les données par adresse, un autre port montrerait une base vide.
  server: { port: 5173, strictPort: true },
})
