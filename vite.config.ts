import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { nodePolyfills } from "vite-plugin-node-polyfills";

export default defineConfig({
  base: "./",
  plugins: [react(), nodePolyfills({ include: ["buffer", "stream", "process"] })],
  define: { global: "globalThis" },
});