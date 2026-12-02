import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        // Librerías aparte: cambian poco y quedan en caché entre actualizaciones de la app.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          supabase: ['@supabase/supabase-js'],
          vendor: ['@tanstack/react-query', 'sonner', 'lucide-react', 'clsx'],
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['logo.png', 'icons/*.png'],
      manifest: {
        name: 'Ccalle Fábrica · Administración',
        short_name: 'Ccalle Fábrica',
        description: 'Administración de la fábrica: proveedores, producción, inventario, costos, ventas y finanzas.',
        lang: 'es',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'any',
        background_color: '#0a0a0a',
        theme_color: '#0a0a0a',
        categories: ['business', 'productivity'],
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          { name: 'Proveedores', url: '/proveedores', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Nuevo proveedor', url: '/proveedores?nuevo=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
          { name: 'Ingresar rollos', url: '/inventario?ingresar=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,svg,woff2}'],
        navigateFallback: '/index.html',
        // Los datos de Supabase nunca se guardan en caché: siempre se piden a la nube.
        navigateFallbackDenylist: [/^\/rest\//, /^\/auth\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
