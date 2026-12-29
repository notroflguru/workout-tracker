import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";
const proxy = { "/api": process.env.API_TARGET || "http://127.0.0.1:8080" };
export default defineConfig({
  server: { proxy },
  preview: { proxy },
  plugins: [
    VitePWA({
      registerType: "autoUpdate",
      manifest: {
        name: "tracker",
        short_name: "tracker",
        lang: "ru",
        theme_color: "#ffffff",
        background_color: "#ffffff",
        display: "standalone",
        start_url: "/",
        icons: [192, 512].map((size) => ({
          src: "/" + size + ".png",
          sizes: size + "x" + size,
          type: "image/png",
        })),
      },
      workbox: {
        globPatterns: ["**/*.{html,js,css,svg,png,webp,woff2}"],
        navigateFallbackDenylist: [/^\/api\//],
      },
    }),
  ],
});
