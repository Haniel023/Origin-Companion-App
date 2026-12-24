import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import { fileURLToPath } from "node:url";

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // The app asks before activating an update (see PwaUpdatePrompt); the
      // service worker is registered from code in production builds only.
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["favicon.svg", "icons/apple-touch-icon-180x180.png"],
      manifest: {
        id: "/",
        name: "ORIGIN COMPANION",
        short_name: "Origin",
        description: "Your personal guide to Warframe progression.",
        lang: "en",
        start_url: "/",
        scope: "/",
        display: "standalone",
        orientation: "any",
        theme_color: "#0B0E14",
        background_color: "#0B0E14",
        categories: ["games", "utilities"],
        icons: [
          { src: "/icons/pwa-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/icons/pwa-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/icons/maskable-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
      },
      workbox: {
        // Only the app itself is cached for offline start. API answers hold
        // personal and time-sensitive data, so they always go to the network
        // and the app shows its offline and stale states instead.
        globPatterns: ["**/*.{js,css,html,svg,png,woff2}"],
        // The interface is English: precache Latin font subsets only. Other
        // scripts still load from the server when a page needs them.
        globIgnores: ["**/*-{cyrillic,cyrillic-ext,greek,greek-ext,vietnamese,devanagari}-*.woff2"],
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/api\//],
        cleanupOutdatedCaches: true,
        runtimeCaching: [],
      },
      devOptions: {
        enabled: false,
      },
    }),
  ],

  resolve: {
    alias: {
      "@": fileURLToPath(
        new URL("./src", import.meta.url)
      ),
    },
  },

  build: {
    rolldownOptions: {
      output: {
        // Split rarely-changing libraries out of the app chunk for better
        // caching. Groups are matched in order (equal priority).
        codeSplitting: {
          groups: [
            {
              name: "react",
              test: /[\\/]node_modules[\\/](react|react-dom|react-router|scheduler)[\\/]/,
            },
            {
              name: "vendor",
              test: /[\\/]node_modules[\\/]/,
            },
          ],
        },
      },
    },
  },

  // "npm start" serves the production build here; /api uses the same proxy.
  preview: {
    port: 4173,
    strictPort: true,
  },

  server:{
    port: 5173,
    strictPort: true,

    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
    },
  },
});