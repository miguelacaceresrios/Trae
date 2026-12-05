import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Permite abrir la vista previa a través de un túnel temporal de Cloudflare.
  preview: { allowedHosts: ['.trycloudflare.com'] },
  // En desarrollo, la API la atiende el servidor propio (npm run servidor).
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
