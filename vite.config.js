import { defineConfig } from 'vite';

export default defineConfig({
  base: '/procedural-planet/',
  server: {
    port: 5174
  },
  build: {
    target: 'esnext'
  }
});
