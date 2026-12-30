import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "durable-object-test-shim",
      resolveId(id) {
        if (id === "cloudflare:workers") return "\0cloudflare:workers";
      },
      load(id) {
        if (id === "\0cloudflare:workers")
          return "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }";
      },
    },
  ],
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  test: {
    globals: true,
    environment: "jsdom",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx", "tests/*.test.ts", "portal/*.test.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
    },
  },
});
