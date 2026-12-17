import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig({
  // Los .env* viven en la raiz del monorepo (mismo lugar que antes del traslado a apps/web).
  envDir: '../..',
  // Solo la define el arnés E2E: levanta dos servidores a la vez y, con una caché común, se pisarían al arrancar en frío.
  cacheDir: process.env.E2E_VITE_CACHE_DIR,
  plugins: [
    react(),
    tailwindcss(),
  ],
  // Playwright escribe aquí sus trazas (.html): sin esto, Vite recargaría las páginas en mitad de otra prueba.
  server: { watch: { ignored: ['**/e2e/.results/**', '**/e2e/.run/**'] } },
})
