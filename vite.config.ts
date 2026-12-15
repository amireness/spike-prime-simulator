import { defineConfig } from 'vite';
export default defineConfig({
  base: './',
  build: { rollupOptions: { input: { academy: 'index.html', upgrade: 'lesson7.html', rescue: 'lesson8.html' } } },
  server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
});
