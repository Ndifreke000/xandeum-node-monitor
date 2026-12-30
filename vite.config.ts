import { defineConfig, type Connect, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
// @ts-expect-error plain JavaScript shared with the Vercel function
import podsHandler from "./api/pods.js";

// Serves /api/pods from the same code as the hosted function, so one command
// is enough to run the site with live data.
const localApi = (): Plugin => {
  const mount = (server: { middlewares: Connect.Server }) => {
    server.middlewares.use("/api/pods", (req, res) => void podsHandler(req, res));
  };
  return { name: "local-api", configureServer: mount, configurePreviewServer: mount };
};

export default defineConfig({
  server: { host: "::", port: 8080 },
  plugins: [react(), localApi()],
  resolve: { alias: { "@": path.resolve(__dirname, "./src") } },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          "chart-vendor": ["recharts"],
        },
      },
    },
    chunkSizeWarningLimit: 2000,
  },
  test: { include: ["tests/**/*.test.{ts,js}"] },
} as Parameters<typeof defineConfig>[0]);
