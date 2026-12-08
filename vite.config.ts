import * as fs from 'node:fs';
import * as path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';

// GitHub Pages serves 404.html for any path it has no file for. Making it a
// copy of index.html lets the app open on its own paths (e.g. /cordales).
const spaFallback = (): Plugin => ({
    name: 'spa-fallback-404',
    apply: 'build',
    writeBundle(options) {
        const dir = options.dir ?? 'dist';
        fs.copyFileSync(path.join(dir, 'index.html'), path.join(dir, '404.html'));
    },
});

// https://vite.dev/config/
export default defineConfig({
    plugins: [react(), spaFallback()],
    base: '/route-viewer/',
});
