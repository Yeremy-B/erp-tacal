import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// base './' para que funcione en GitHub Pages (cualquier carpeta) y en vistas previas.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/pruebas/preparar.ts'],
  },
} as never);
