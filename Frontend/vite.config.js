import { defineConfig } from "vite";

export default defineConfig({
  esbuild: { jsx: "automatic" },
  server: {
    proxy: {
      "/user": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/chat": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
      "/msg": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});
