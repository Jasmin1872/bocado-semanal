import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  plugins: [{
    name: "usar-inicio-actual",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url === "/index.html") req.url = "/";
        next();
      });
    },
  }, react(), VitePWA({
    registerType: "autoUpdate",
    workbox: {
      ...(command === "serve" ? { navigateFallback: "/" } : {}),
      globPatterns: ["**/*.{js,css,html,ico,png,svg,jpg,jpeg,webp,ttf}"],
      globIgnores: ["service-worker.js", "screenshots/**"],
      runtimeCaching: [{
        urlPattern: /^https?:\/\/[^/]+\/api\/catalog\/(providers|dishes)\/[a-f0-9]{24}\/image$/,
        handler: "CacheFirst",
        options: { cacheName: "bocado-imagenes-publicas", cacheableResponse: { statuses: [200] }, expiration: { maxEntries: 100, maxAgeSeconds: 604800 } }
      }]
    },
    manifest: {
      name: "Bocado Semanal",
      short_name: "Bocado Semanal",
      description: "Menus semanales de comida preparada.",
      lang: "es",
      scope: "/",
      start_url: "/",
      display: "standalone",
      background_color: "#ffffff",
      theme_color: "#051f20",
      icons: [
        {
          src: "/icons/Icon-192x192.png?v=2",
          sizes: "192x192",
          type: "image/png"
        },
        {
          src: "/icons/Icon-512x512.png?v=2",
          sizes: "512x512",
          type: "image/png"
        }
      ],

    },
    devOptions: {
      enabled: true,
    }
  })],
}))
