import { afterEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/clean-up/route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const call = (authorization?: string) =>
  GET(new Request("http://localhost", { headers: authorization ? { authorization } : {} }));

test("only Vercel can start the clean-up", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  expect((await call("Bearer undefined")).status).toBe(401);
  expect(fetch).not.toHaveBeenCalled();
});
