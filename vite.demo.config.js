// Builds a single self-contained HTML demo of the app (sample data, no backend).
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
export default defineConfig({
  base: './',
  define: { 'import.meta.env.VITE_DEMO': JSON.stringify('1') },
  plugins: [viteSingleFile()],
  build: { outDir: 'dist-demo', target: 'es2020', assetsInlineLimit: 100000000 },
});
