import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

/**
 * Génère le service worker au moment du build en y injectant la liste
 * exacte des fichiers produits (précache complet pour le hors ligne).
 * Choix : pas de dépendance supplémentaire (Workbox) pour un worker de 60 lignes.
 */
function serviceWorker(): Plugin {
  return {
    name: 'jammer-core-sw',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map'));
      const statics = [
        './',
        'index.html',
        'manifest.webmanifest',
        'icons/apple-touch-icon.png',
        'icons/icon-192.png',
        'icons/icon-512.png',
        'icons/favicon-32.png',
        'icons/jammer-core-icon.svg',
      ];
      const version = Date.now().toString(36);
      const template = readFileSync('src/sw-template.js', 'utf8');
      const source = template
        .replace('__VERSION__', version)
        .replace('__PRECACHE__', JSON.stringify([...new Set([...statics, ...files])], null, 2));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Chemins relatifs : fonctionne aussi bien à la racine (Netlify, Vercel)
  // que dans un sous-dossier (GitHub Pages).
  base: './',
  plugins: [react(), serviceWorker()],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
