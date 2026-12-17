import path from "node:path";
import { defineConfig } from "vitest/config";

// Formatters read the host time zone and locale (`toLocaleDateString(undefined, …)`),
// so pin both before the test workers start; they inherit this environment.
process.env.TZ = "UTC";
process.env.LANG = "en_US.UTF-8";
process.env.LC_ALL = "en_US.UTF-8";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src/mainview"),
      "@shared": path.resolve(import.meta.dirname, "./src/shared"),
    },
  },
  test: {
    environment: "happy-dom",
    include: ["src/**/*.test.{ts,tsx}", "scripts/**/*.test.ts"],
    restoreMocks: true,
    env: { TZ: "UTC", LANG: "en_US.UTF-8", LC_ALL: "en_US.UTF-8" },
  },
});
