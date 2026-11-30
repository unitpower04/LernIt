import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  css: { postcss: { plugins: [] } },
  build: { outDir: 'dist/client', emptyOutDir: true },
  test: { include: ['tests/**/*.test.ts'] },
} as any);
