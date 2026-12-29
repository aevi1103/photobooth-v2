import { defineConfig, type PlaywrightTestConfig } from "@playwright/test";
import { BOOTHS, booth } from "./e2e/booth";

type Servers = Extract<PlaywrightTestConfig["webServer"], unknown[]>;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: BOOTHS, // each worker has its own booth and simulated camera
  timeout: 40_000,
  reporter: "line",
  use: {
    viewport: { width: 1920, height: 1080 },
    permissions: ["camera"],
    trace: "retain-on-failure",
    launchOptions: {
      args: [
        "--use-fake-device-for-media-stream",
        "--use-fake-ui-for-media-stream",
        "--enable-unsafe-swiftshader",
      ],
    },
  },
  webServer: Array.from({ length: BOOTHS }, (_, index) => booth(index)).flatMap(
    ({ web, camera, data, database }): Servers => [
      {
        command: `uv run uvicorn --factory booth.api:from_env --host 127.0.0.1 --port ${new URL(camera).port}`,
        cwd: "../camera",
        url: `${camera}/status`,
        env: { BOOTH_CAMERA: "fake", BOOTH_DATA: `../web/${data}`, DATABASE_URL: database },
      },
      {
        command: `pnpm exec next start -p ${new URL(web).port}`,
        url: web,
        env: { CAMERA_URL: camera, STAFF_PIN: "2468" },
      },
    ],
  ),
});
