import { readdirSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import {
  button,
  expectFits,
  expectLivePicture,
  filteredPhoto,
  guestPicture,
  livePicture,
  mine,
  newestPhoto,
  openBooth,
  photos,
  pickedFilter,
  pickFilter,
  picture,
  printedPaper,
  ready,
  reviewing,
  settings,
  showEvent,
  signIn,
  simulate,
  status,
  test,
  watchPrinting,
} from "./booth";

test.beforeEach(({ request }) => ready(request));

test("take a photo, choose Mono, and finish", async ({ page, request }) => {
  await page.goto("/");
  await expect(page.getByText("Simulated camera")).toBeVisible();
  await button(page, "Touch to start").click();
  await reviewing(page);
  await pickFilter(page, "Mono");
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

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  test(`a guest gets a code for the photo on a ${width}x${height} touchscreen`, async ({
    page,
    request,
  }) => {
    const image = await page.goto("/").then(() => picture(page, 600, 800));
    const { id } = await (
      await request.post(`${mine().camera}/event-images`, { data: Buffer.from(image) })
    ).json();
    await showEvent(request, { title: "Ana and Ben", image: id });
    await page.setViewportSize({ width, height });
    let asked = "";
    await page.route("**/guest-link", (route) => {
      asked = route.request().url();
      return route.fulfill({ json: { url: `https://gallery.example/p/${"a".repeat(43)}` } });
    });
    await openBooth(page);
    await button(page, "Touch to start").click();
    await reviewing(page);
    await button(page, "Done").click();
    await expect(page.getByRole("img", { name: "QR code of your photo" })).toBeInViewport({
      ratio: 1,
      timeout: 15_000,
    });
    await expect(page.getByRole("timer")).toContainText(/Next photo in (30|29|28)/);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/code-${width}.png` });
    const [photo] = await photos(request);
    expect(asked).toContain(`/api/photos/${photo.id}/guest-link`);
    await button(page, "Done").click();
    await expect(button(page, "Touch to start")).toBeVisible();
  });
}

/** Drags a finger or mouse over the photo. */
async function swipe(page: Page, distance: number, steps = 5) {
  const { x, y, width, height } = (await guestPicture(page).boundingBox())!;
  const from = x + width / 2 - distance / 2;
  await page.mouse.move(from, y + height / 2);
  await page.mouse.down();
  await page.mouse.move(from + distance, y + height / 2, { steps });
  await page.mouse.up();
}

/** The photo in front is in the middle of the screen again. */
const expectSettled = (page: Page) =>
  expect
    .poll(async () => {
      const { x, width } = (await guestPicture(page).boundingBox())!;
      return Math.abs(x + width / 2 - page.viewportSize()!.width / 2);
    })
    .toBeLessThan(1);

test("a swipe shows the photo with the next or the previous filter", async ({ page }) => {
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(pickedFilter(page)).toHaveText("Original");
  const color = () =>
    guestPicture(page)
      .locator("canvas")
      .evaluate((canvas: HTMLCanvasElement) => {
        const [r, g, b, a] = canvas
          .getContext("2d")!
          .getImageData(canvas.width / 2, canvas.height / 4, 1, 1).data;
        return a && Math.max(r, g, b) - Math.min(r, g, b);
      });
  expect(await color()).toBeGreaterThan(20);

  await swipe(page, -300);
  await expect(pickedFilter(page)).toHaveText("Vivid");
  await expectSettled(page);
  await swipe(page, -1_200, 2); // long and fast, still one filter
  await expect(pickedFilter(page)).toHaveText("Warm");
  await expectSettled(page);
  await swipe(page, -300);
  await expect(pickedFilter(page)).toHaveText("Mono");
  await expectSettled(page);
  expect(await color()).toBeLessThanOrEqual(4);
  await swipe(page, 300);
  await expect(pickedFilter(page)).toHaveText("Warm");
});

test("the filters go around, and a tap during the move leaves no photo halfway", async ({
  page,
}) => {
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(guestPicture(page)).toBeVisible();
  await swipe(page, 300); // back from the first
  await expect(pickedFilter(page)).toHaveText("Cinematic");
  await expectSettled(page);
  await page.keyboard.press("ArrowRight");
  await expect(pickedFilter(page)).toHaveText("Original");
  await page.mouse.click(300, 160); // next to the photo
  await expectSettled(page);
  await expect(pickedFilter(page)).toHaveText("Original");
});

test("the arrow keys pick a filter right after the photo, and after a retake", async ({ page }) => {
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  const filters = page.getByRole("group", { name: "Filters" });
  await expect(filters).toBeFocused();
  await page.screenshot({ path: "test-results/screens/filters-focused.png" });
  const first = await pickedFilter(page).textContent();
  await page.keyboard.press("ArrowRight");
  await expect(pickedFilter(page)).not.toHaveText(first!);
  await page.keyboard.press("ArrowLeft");
  await expect(pickedFilter(page)).toHaveText(first!);
  await button(page, "Retake").click();
  await expect(filters).toHaveCount(0);
  await reviewing(page);
  await expect(filters).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(pickedFilter(page)).not.toHaveText(first!);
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
  await expect(guestPicture(page)).toBeVisible();
  await page.clock.runFor(40_000);
  await pickFilter(page, "Warm"); // a touch starts the wait again
  await page.clock.runFor(40_000);
  await reviewing(page);
  await page.clock.runFor(6_000);
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  await page.clock.runFor(5_500);
  await expect(button(page, "Touch to start")).toBeVisible();
  await expect(guestPicture(page)).toHaveCount(0);
  expect((await photos(request))[0].filter).toBe("warm");
});

const look = (page: Page) =>
  livePicture(page).evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());

test("the live picture moves and fills its place without black bars", async ({ page }) => {
  await openBooth(page);
  await expectLivePicture(page);
  const first = await look(page);
  await expect.poll(() => look(page)).not.toBe(first);
  const { width, height } = (await livePicture(page).boundingBox())!;
  expect(width / height).toBeCloseTo(3 / 2, 2);
  await page.screenshot({ path: "test-results/screens/live-picture.png" });
});

test("the live picture is framed in the middle, over still waves", async ({ page }) => {
  await openBooth(page);
  await expectLivePicture(page);
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await button(page, "Touch to start").click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.waitForTimeout(900);
    await page.screenshot({ path: `test-results/screens/countdown-${width}.png` });
    const box = (await livePicture(page).boundingBox())!;
    expect(box.x + box.width / 2).toBeCloseTo(width / 2, 0);
    expect(box.y + box.height / 2).toBeCloseTo(height / 2, 0);
    expect(box.height / height).toBeCloseTo(0.8, 1);
    const waves = (await page.locator("canvas[aria-hidden]").boundingBox())!;
    expect(waves).toEqual({ x: 0, y: 0, width, height });
    await reviewing(page);
    await button(page, "Done").click();
    await expect(button(page, "Touch to start")).toBeVisible({ timeout: 15_000 });
  }
});

test("an event's image floats over still waves", async ({ page, request }) => {
  await page.goto("/");
  const data = Buffer.from(await picture(page, 900, 600));
  const { id } = await (await request.post(`${mine().camera}/event-images`, { data })).json();
  await showEvent(request, { title: "Ana and Ben", image: id });
  await openBooth(page);
  const start = button(page, "Touch to start");
  await expect(start.locator("img")).toBeVisible();
  await expect
    .poll(() => start.locator("canvas[aria-hidden]").boundingBox())
    .toEqual({ x: 0, y: 0, ...page.viewportSize()! });
  const corner = () => page.screenshot({ clip: { x: 700, y: 980, width: 400, height: 90 } });
  const staysStill = async () => {
    const first = await corner();
    await page.waitForTimeout(1_000);
    return (await corner()).equals(first);
  };
  await expect.poll(staysStill, { timeout: 15_000 }).toBe(true);
  const top = async () => (await start.locator("img").boundingBox())!.y;
  const firstTop = await top();
  await expect.poll(async () => Math.abs((await top()) - firstTop)).toBeGreaterThan(3);
  await expect(start.locator("img")).toHaveCSS("border-top-width", "0px");
  await page.screenshot({ path: "test-results/screens/event-waves.png" });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(start.locator("img")).toHaveCSS("animation-name", "none");
});

test("the booth works on a screen that cannot draw the waves", async ({ page }) => {
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string) {
      return kind.startsWith("webgl") ? null : getContext.call(this, kind);
    } as typeof getContext;
  });
  await openBooth(page);
  await expectLivePicture(page);
  await expect(button(page, "Touch to start")).toBeVisible();
});

test("the live picture is sharpened", async ({ page }) => {
  await openBooth(page);
  await expectLivePicture(page);
  const brightest = await livePicture(page).evaluate((canvas: HTMLCanvasElement) => {
    const { data } = canvas.getContext("2d")!.getImageData(0, 300, canvas.width, 1);
    return Math.max(...data.filter((_, index) => index % 4 === 1));
  });
  expect(brightest).toBeGreaterThan(225); // the bar is 211, and its edges stand out
});

test("photos still work without the preview, and the preview returns", async ({
  page,
  request,
}) => {
  await openBooth(page);
  await expectLivePicture(page);
  await simulate(request, "no_preview");
  await expect(page.getByText("Preview unavailable")).toBeVisible({ timeout: 8_000 });
  await button(page, "Touch to start").click();
  await reviewing(page);
  await button(page, "Done").click();
  await simulate(request, "ok");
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
    await expectLivePicture(page);
    await expectFits(page);
    await shot("start");
    await button(page, "Touch to start").click();
    await page.waitForTimeout(500);
    await shot("countdown");
    await expect(guestPicture(page)).toBeVisible({ timeout: 15_000 });
    const waves = page.locator("canvas[aria-hidden]").nth(1); // the first is on the live screen behind
    expect(await waves.boundingBox()).toEqual({ x: 0, y: 0, width, height });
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
  await showEvent(request, { title: "Ana and Ben" });
  const theme = { ...saved.theme, color: "#c70036", heading_font: "lora" };
  const data = { ...saved, theme };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  const html = await (await request.get("/")).text();
  expect(html).toContain("Ana and Ben");
  expect(html).toMatch(/<html[^>]*theme-color[^>]*--primary:#c70036[^>]*var\(--font-lora\)/);
});

for (const orientation of ["portrait", "portrait-left"]) {
  test(`${orientation}: a guest sees, gets and prints an upright photo`, async ({
    page,
    request,
  }) => {
    const data = { ...(await settings(request)), orientation };
    expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
    await watchPrinting(page);
    for (const [width, height] of [
      [1280, 800],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await openBooth(page);
      const shot = (name: string) =>
        page.screenshot({ path: `test-results/screens/${orientation}-${name}-${width}.png` });
      await expect
        .poll(() =>
          livePicture(page).evaluate((canvas: HTMLCanvasElement) => canvas.height / canvas.width),
        )
        .toBeCloseTo(3 / 2, 1);
      const live = (await livePicture(page).boundingBox())!;
      expect(live.width / live.height).toBeCloseTo(2 / 3, 2);
      await button(page, "Touch to start").click();
      await page.waitForTimeout(500);
      await shot("countdown");
      await reviewing(page);
      await expect(guestPicture(page)).toBeVisible();
      await expectFits(page);
      await shot("review");
      await pickFilter(page, "Mono");
      await button(page, "Done").click();
      await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({
        timeout: 15_000,
      });
    }
    const [photo] = await photos(request);
    expect(photo).toMatchObject({ orientation, filter: "mono" });
    expect(photo.width / photo.height).toBeCloseTo(2 / 3, 2);
    const jpeg = (await filteredPhoto(request, photo.id)).toString("base64");
    const saved = await page.evaluate(async (base64) => {
      const blob = await (await fetch(`data:image/jpeg;base64,${base64}`)).blob();
      const { width, height } = await createImageBitmap(blob);
      return width / height;
    }, jpeg);
    expect(saved).toBeCloseTo(2 / 3, 2);

    await signIn(page);
    await newestPhoto(page).getByRole("button").click();
    await button(page, "Print").click();
    expect(await printedPaper(page)).toEqual([288, 432]);
  });
}

for (const [mode, isLight] of [
  ["light", true],
  ["dark", false],
] as const) {
  test(`the screen around the live picture is ${mode} in ${mode} mode`, async ({
    page,
    request,
  }) => {
    const current = await settings(request);
    const data = { ...current, countdown: 10, theme: { ...current.theme, mode } };
    expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
    await showEvent(request, { title: "Ana & Ben", details: "Welcome to our party" });
    await openBooth(page);
    await expectLivePicture(page);
    const brightness = async (x: number, y: number) => {
      const clip = { x, y, width: 40, height: 40 };
      const png = (await page.screenshot({ clip })).toString("base64");
      return page.evaluate(async (base64) => {
        const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
        const context = new OffscreenCanvas(1, 1).getContext("2d")!;
        context.imageSmoothingQuality = "high";
        context.drawImage(await createImageBitmap(blob), 0, 0, 1, 1);
        return context.getImageData(0, 0, 1, 1).data[1];
      }, png);
    };
    const textColor = await page
      .getByText("Ana & Ben")
      .evaluate((text) => getComputedStyle(text).color);
    const pageText = await page.evaluate(() => getComputedStyle(document.body).color);
    expect(textColor).toBe(pageText);
    expect((await brightness(60, 500)) > 128).toBe(isLight);
    await page.screenshot({ path: `test-results/screens/start-${mode}.png` });
    await button(page, "Touch to start").click();
    await expect(page.getByRole("timer")).toBeVisible();
    await page.waitForTimeout(900);
    expect((await brightness(60, 500)) > 128).toBe(isLight);
    await page.screenshot({ path: `test-results/screens/countdown-${mode}.png` });
    await reviewing(page);
  });
}
