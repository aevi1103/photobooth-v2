import { readdirSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  button,
  expectFits,
  filteredPhoto,
  mine,
  photos,
  ready,
  reviewing,
  settings,
  simulate,
  status,
  test,
} from "./booth";

test.beforeEach(({ request }) => ready(request));

test("take a photo, choose Mono, and finish", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByText("Simulated camera")).toBeVisible();
  await button(page, "Touch to start").click();
  await reviewing(page);
  await button(page, "Mono").click();
  await expect(button(page, "Mono")).toHaveAttribute("aria-pressed", "true");
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  await expect(button(page, "Touch to start")).toBeVisible({ timeout: 7_000 });
  const [photo] = await photos(request);
  expect(photo).toMatchObject({ kind: "guest", filter: "mono", width: 6240 });
  expect((await filteredPhoto(request, photo.id)).length).toBeGreaterThan(10_000);
  // Only the original stays on disk; the compressed copy moves into the database.
  await expect
    .poll(() => readdirSync(`${mine().data}/photos/${photo.id}`), { timeout: 10_000 })
    .toEqual(["original.jpg"]);
});

test("one retake", async ({ page, request }) => {
  const before = (await status(request)).photo_count;
  await page.goto("/");
  await button(page, "Touch to start").click();
  await button(page, "Retake").click({ timeout: 15_000 });
  await reviewing(page);
  await expect(button(page, "Retake")).toHaveCount(0);
  expect((await status(request)).photo_count).toBe(before + 2); // every original is kept
});

test("a failed photo offers another try, then the host, then recovers", async ({
  page,
  request,
}) => {
  await simulate(request, "not_fired");
  await page.goto("/");
  await button(page, "Touch to start").click();
  await expect(page.getByRole("heading", { name: "Let's try that again" })).toBeVisible({
    timeout: 15_000,
  });
  await expectFits(page);
  await button(page, "Try again").click();
  await expect(page.getByRole("heading", { name: "Please get the host" })).toBeVisible({
    timeout: 15_000,
  });
  await simulate(request, "ok");
  await expect(button(page, "Touch to start")).toBeVisible({ timeout: 20_000 });
});

test("a disconnected camera shows the host screen by itself", async ({ page, request }) => {
  await page.goto("/");
  await expect(button(page, "Touch to start")).toBeVisible();
  await simulate(request, "offline");
  await expect(page.getByRole("heading", { name: "Please get the host" })).toBeVisible({
    timeout: 15_000,
  });
});

test("a guest who walks away leaves nothing on the screen", async ({ page, request }) => {
  await page.clock.install();
  await page.goto("/");
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(page.locator("canvas")).toBeVisible();
  await page.clock.runFor(40_000);
  await button(page, "Warm").click(); // a touch starts the wait again
  await page.clock.runFor(40_000);
  await reviewing(page);
  await page.clock.runFor(6_000);
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  await page.clock.runFor(5_500);
  await expect(button(page, "Touch to start")).toBeVisible();
  await expect(page.locator("canvas")).toHaveCount(0);
  expect((await photos(request))[0].filter).toBe("warm");
});

test("photos still work without the preview, and the preview returns", async ({ page }) => {
  await page.addInitScript(() => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    const flags = window as unknown as { unplugged?: boolean };
    navigator.mediaDevices.getUserMedia = (options) =>
      flags.unplugged
        ? Promise.reject(new DOMException("unplugged", "NotFoundError"))
        : real(options);
  });
  await page.goto("/");
  const video = page.locator("video");
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.videoWidth)).toBeGreaterThan(0);
  await video.evaluate((element: HTMLVideoElement) => {
    (window as unknown as { unplugged?: boolean }).unplugged = true;
    const [track] = (element.srcObject as MediaStream).getTracks();
    track.stop();
    track.dispatchEvent(new globalThis.Event("ended"));
  });
  await expect(page.getByText("Preview unavailable")).toBeVisible();
  await button(page, "Touch to start").click();
  await reviewing(page);
  await button(page, "Done").click();
  await page.evaluate(() => {
    (window as unknown as { unplugged?: boolean }).unplugged = false;
  });
  await expect(button(page, "Touch to start")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Preview unavailable")).toBeHidden({ timeout: 8_000 });
});

test("a failed save still thanks the guest", async ({ page }) => {
  let tries = 0;
  await page.route("**/filtered?*", (route) => {
    tries += 1;
    return route.fulfill({ status: 503, json: { code: "offline" } });
  });
  await page.goto("/");
  await button(page, "Touch to start").click();
  await button(page, "Done").click({ timeout: 15_000 });
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  expect(tries).toBe(3);
});

test("a double tap takes one photo", async ({ page, request }) => {
  const before = (await status(request)).photo_count;
  await page.goto("/");
  await button(page, "Touch to start").dblclick();
  await reviewing(page);
  expect((await status(request)).photo_count).toBe(before + 1);
});

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  test(`fits a ${width}x${height} touchscreen`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    const shot = (name: string) =>
      page.screenshot({ path: `test-results/screens/${name}-${width}.png` });
    await expect
      .poll(() => page.locator("video").evaluate((v: HTMLVideoElement) => v.videoWidth))
      .toBeGreaterThan(0);
    await expectFits(page);
    await shot("start");
    await button(page, "Touch to start").click();
    await page.waitForTimeout(500);
    await shot("countdown");
    await expect(page.locator("canvas")).toBeVisible({ timeout: 15_000 });
    await expectFits(page);
    await shot("review");
    await button(page, "Done").click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({
      timeout: 15_000,
    });
    await shot("done");
  });
}

test("the page arrives with the event and its theme", async ({ request }) => {
  const saved = await settings(request);
  const event = { title: "Ana and Ben", details: "", image: null };
  const theme = { ...saved.theme, color: "#c70036", heading_font: "lora" };
  const data = { ...saved, event, theme };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  const html = await (await request.get("/")).text();
  expect(html).toContain("Ana and Ben");
  expect(html).toMatch(/<html[^>]*theme-color[^>]*--primary:#c70036[^>]*var\(--font-lora\)/);
});
