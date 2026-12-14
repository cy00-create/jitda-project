import { defineConfig } from 'vite';

export default defineConfig({
  root: 'public',
  publicDir: false,
  envDir: '.',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    sourcemap: false
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': 'http://127.0.0.1:3001',
      '/admin': 'http://127.0.0.1:3001',
      '/admin.html': 'http://127.0.0.1:3001'
    }
  }
});
