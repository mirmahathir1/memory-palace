import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

export default defineConfig({
  base: '/memory-palace/', // GitHub Pages serves the site from the repository's name
  plugins: [vue()],
});
