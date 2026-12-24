import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  // Caminhos relativos: o build funciona em qualquer pasta de qualquer hospedagem.
  base: './',
  plugins: [react()],
})
