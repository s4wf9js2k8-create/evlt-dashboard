import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {readdirSync, copyFileSync, mkdirSync} from 'node:fs';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [react(), tailwindcss(), {
      name: 'evlt-classic-scripts',
      closeBundle() {
        for (const file of readdirSync('.').filter(file => file.endsWith('.js'))) copyFileSync(file, path.join('dist', file));
        mkdirSync('dist/functions', {recursive: true});
        for (const file of ['dashboard-model.js', 'assignment-model.js']) copyFileSync(path.join('functions', file), path.join('dist/functions', file));
      },
    }],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
