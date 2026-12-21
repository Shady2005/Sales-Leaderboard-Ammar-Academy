import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // Allow importing shared Phase 0 fixture JSON files from ../fixtures during local development.
      allow: [resolve(__dirname, "..")],
    },
  },
});
