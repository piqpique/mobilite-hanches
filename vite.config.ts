import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const build = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
}).format(new Date());

/** Version Claude : pas de service worker, donc un module d'enregistrement vide. */
const noServiceWorker: Plugin = {
  name: 'sans-service-worker',
  resolveId: (id) => (id === 'virtual:pwa-register' ? '\0sans-sw' : undefined),
  load: (id) => (id === '\0sans-sw' ? 'export const registerSW = () => {};' : undefined),
};

/** `vite build` : l'app installable. `vite build --mode claude` : la version ouverte dans Claude. */
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  // Version Claude : polices et images dans la page, un seul fichier à publier.
  build: mode === 'claude' ? { outDir: 'dist-claude', assetsInlineLimit: () => true, modulePreload: false } : {},
  publicDir: mode === 'claude' ? false : 'public',
  plugins: [
    mode === 'claude'
      ? noServiceWorker
      : VitePWA({
          registerType: 'autoUpdate',
          manifest: {
            name: 'Mobilité épaules et hanches',
            short_name: 'Mobilité',
            description: 'Mobilité guidée des épaules et des hanches, 15 minutes par séance au plus.',
            lang: 'fr',
            display: 'standalone',
            start_url: './',
            background_color: '#101314',
            theme_color: '#101314',
            icons: [
              { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
              { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            ],
          },
          // Polices de la charte comprises : l'app reste à la charte en mode avion.
          workbox: { globPatterns: ['**/*.{js,css,html,png,svg,woff2}'] },
        }),
  ],
}));
