import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Alles in één HTML-bestand: makkelijk te delen en werkt zonder server.
export default defineConfig({
  base: './',
  plugins: [viteSingleFile()],
  build: { target: 'safari16', chunkSizeWarningLimit: 1500 },
});
