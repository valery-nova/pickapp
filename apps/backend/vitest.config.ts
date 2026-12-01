import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  resolve: {
    alias: {
      "@pickapp/contracts": path.resolve(__dirname, "../../packages/contracts/src/index.ts"),
      "@": path.resolve(__dirname, "src"),
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
