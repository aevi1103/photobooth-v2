import { defineConfig } from "@playwright/test";

const camera = "http://127.0.0.1:8010";

export default defineConfig({
  testDir: "e2e",
  workers: 1, // one booth, one camera
  timeout: 30_000,
  reporter: "line",
  use: {
    baseURL: "http://localhost:3010",
    viewport: { width: 1920, height: 1080 },
    permissions: ["camera"],
    trace: "retain-on-failure",
    launchOptions: {
      args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--enable-unsafe-swiftshader"],
    },
  },
  webServer: [
    {
      command: "uv run uvicorn --factory booth.api:from_env --host 127.0.0.1 --port 8010",
      cwd: "../camera",
      url: `${camera}/status`,
      env: { BOOTH_CAMERA: "fake", BOOTH_DATA: "../web/test-results/data" },
    },
    {
      command: "pnpm build && pnpm exec next start -p 3010",
      url: "http://localhost:3010",
      env: { CAMERA_URL: camera, STAFF_PIN: "2468" },
      timeout: 120_000,
    },
  ],
});
