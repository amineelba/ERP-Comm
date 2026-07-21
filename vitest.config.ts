import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@/app": path.resolve(dirname, "./app"),
      "@/modules": path.resolve(dirname, "./src/modules"),
      "@/shared": path.resolve(dirname, "./src/shared"),
      "@/tests": path.resolve(dirname, "./tests"),
    },
  },
  test: {
    environment: "node",
    setupFiles: ["./tests/setup/load-env.ts"],
    include: ["tests/unit/**/*.test.ts", "tests/integration/**/*.test.ts"],
    hookTimeout: 30_000,
    testTimeout: 30_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      include: ["src/shared/**/*.ts"],
      exclude: [
        "src/shared/**/*.d.ts",
        "**/*.config.*",
        "src/shared/ports/**",
        "src/shared/db/migrate.ts",
        "src/shared/db/provision.ts",
        "src/shared/db/schema.ts",
        "src/shared/db/schema/**",
      ],
      thresholds: {
        lines: 70,
        functions: 70,
        branches: 65,
        statements: 70,
      },
    },
  },
});
