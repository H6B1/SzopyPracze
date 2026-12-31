import { defineConfig } from 'vite';
import pkg from './package.json' with { type: 'json' };

// CI passes the version it is about to tag; local builds use package.json.
const version = process.env.APP_VERSION || pkg.version;

// Relative base so the build works on GitHub Pages under any repo name.
export default defineConfig({
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) }, // shown in the menu
  build: {
    chunkSizeWarningLimit: 2000,
    // Phaser in its own file: after a new version of the game the browser downloads only the game
    rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'phaser', test: /node_modules[\\/]phaser/ }] } } },
  },
});
