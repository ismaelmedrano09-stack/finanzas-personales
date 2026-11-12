import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// En desarrollo y en vista previa, las llamadas a /api se envían a la API de Express.
const proxy = { '/api': { target: 'http://localhost:4000', changeOrigin: true } }

export default defineConfig({
  plugins: [vue()],
  server: { port: 3000, strictPort: true, proxy },
  preview: { proxy }
})
