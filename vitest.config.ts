import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}"],
    exclude: [".claude/**", "node_modules/**", "dist/**"],
    testTimeout: 15000,
  },
});
