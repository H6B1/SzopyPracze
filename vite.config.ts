import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// Relative base so the build works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(pkg.version) }, // shown in the menu
  build: { chunkSizeWarningLimit: 2000 },
});
