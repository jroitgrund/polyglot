/// <reference types="vitest/config" />
import { minimal2023Preset } from "@vite-pwa/assets-generator/config";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// `--ground` of src/ui/tokens.css, in sRGB, because the manifest and the PNG icons take no oklch.
const GROUND = "#f7f6fa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      injectRegister: false,
      devOptions: { enabled: false },
      pwaAssets: {
        image: "public/favicon.svg",
        preset: {
          ...minimal2023Preset,
          maskable: { sizes: [512], resizeOptions: { background: GROUND } },
          apple: { sizes: [180], resizeOptions: { background: GROUND } },
        },
      },
      manifest: {
        id: "/",
        name: "Polyglot",
        short_name: "Polyglot",
        description: "Language decks with audio, reviewed a little every day.",
        start_url: "/",
        display: "standalone",
        orientation: "portrait",
        theme_color: GROUND,
        background_color: GROUND,
      },
      workbox: {
        // The FSRS model chunks load lazily, so a start with no network needs them precached.
        globPatterns: ["**/*.{html,js,css,svg,png,ico,wasm}"],
        navigateFallback: "/index.html",
        cleanupOutdatedCaches: true,
      },
    }),
  ],
  test: {
    environment: "jsdom",
    // A time zone with daylight saving time, so the tests cover the day boundary on its change days.
    env: { TZ: "Europe/Paris" },
  },
});
