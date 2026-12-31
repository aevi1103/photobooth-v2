import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const resolve = { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } };

export default defineConfig({
  test: {
    coverage: {
      include: ["{app,components,features,hooks,lib,stores}/**/*.{ts,tsx}"],
      exclude: ["components/ui/**", "features/*/types/**"],
      reporter: [["text", { maxCols: 120 }], "html"],
    },
    projects: [
      {
        resolve,
        test: {
          name: "logic",
          include: ["tests/*.test.ts"],
          env: { STAFF_PIN: "2468", CAMERA_URL: "http://camera.invalid" },
        },
      },
      {
        resolve,
        test: {
          name: "components",
          include: ["tests/components/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["tests/components/setup.ts"],
        },
      },
    ],
  },
});
