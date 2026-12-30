import { afterEach, expect, test, vi } from "vitest";
import { GET } from "@/app/api/clean-up/route";
import { cleanUp } from "@/features/gallery/services/clean-up";

vi.mock("@/features/gallery/services/clean-up", () => ({ cleanUp: vi.fn(async () => 2) }));

afterEach(() => {
  vi.unstubAllEnvs();
});

const call = (authorization?: string) =>
  GET(new Request("http://localhost", { headers: authorization ? { authorization } : {} }));

test("only Vercel can start the clean-up", async () => {
  expect((await call()).status).toBe(401);
  expect((await call("Bearer wrong")).status).toBe(401);
  vi.stubEnv("CRON_SECRET", "");
  expect((await call("Bearer ")).status).toBe(401);
  expect((await call("Bearer undefined")).status).toBe(401);
  expect(cleanUp).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  expect(await (await call("Bearer cron")).json()).toEqual({ deleted: 2 });
});
