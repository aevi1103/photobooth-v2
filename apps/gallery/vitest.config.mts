import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const DATABASE_URL =
  process.env.TEST_GALLERY_DATABASE_URL ?? "postgresql://booth@127.0.0.1:5434/gallery_test"; // started by scripts/with-test-db.sh

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["tests/*.test.ts"],
    globalSetup: "tests/prepare-db.ts",
    fileParallelism: false, // they share the database
    env: { DATABASE_URL, BOOTH_KEY: "booth", CRON_SECRET: "cron" },
  },
});
