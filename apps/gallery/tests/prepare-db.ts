import { execFileSync } from "node:child_process";
import type { TestProject } from "vitest/node";

export default function prepare({ config }: TestProject) {
  const { DATABASE_URL } = config.env;
  execFileSync("node", ["lib/prepare-db.mjs"], {
    env: { ...process.env, DATABASE_URL, DATABASE_URL_UNPOOLED: "" },
    stdio: "inherit",
  });
}
