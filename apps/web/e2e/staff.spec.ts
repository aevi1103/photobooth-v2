import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { button, expectFits, filteredPhoto, mine, photos, resetSettings, reviewing, settings, simulate, status, test } from "./booth";

test.beforeEach(async ({ request }) => {
  await simulate(request, "ok");
  await expect.poll(async () => (await status(request)).connected, { timeout: 10_000 }).toBe(true);
  await resetSettings(request);
});

const pinPad = (page: Page) => page.getByRole("heading", { name: "Staff PIN" });

async function holdCorner(page: Page, ms: number) {
  await page.mouse.move(page.viewportSize()!.width - 20, 20);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
}

async function enter(page: Page, pin: string) {
  for (const digit of pin) await button(page, digit).click();
  await button(page, "Enter").click();
}

async function signIn(page: Page) {
  await page.goto("/staff");
  await enter(page, "2468");
  await expect(page.getByRole("heading", { name: "Staff", exact: true })).toBeVisible();
}

test("only a long hold in the corner opens the PIN pad", async ({ page }) => {
  await page.goto("/");
  await expect(button(page, "Touch to start")).toBeVisible();
  await holdCorner(page, 1_000);
  await page.waitForTimeout(2_500);
  await expect(button(page, "Touch to start")).toBeVisible(); // neither opened nor started a photo
  await holdCorner(page, 3_300);
  await expect(pinPad(page)).toBeVisible();
  await button(page, "Back to booth").click();
  await expect(button(page, "Touch to start")).toBeVisible();
});

test("the corner does nothing while a guest is choosing a filter", async ({ page }) => {
  await page.goto("/");
  await button(page, "Touch to start").click();
  await expect(button(page, "Done")).toBeVisible({ timeout: 15_000 });
  await holdCorner(page, 3_300);
  await expect(button(page, "Done")).toBeVisible();
});

test("the corner works on the host screen", async ({ page, request }) => {
  await simulate(request, "offline");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Please get the host" })).toBeVisible({ timeout: 15_000 });
  await holdCorner(page, 3_300);
  await expect(pinPad(page)).toBeVisible();
});

// Runs its steps in one test because five wrong tries lock the pad for a minute.
test("wrong PINs are refused, then the pad locks", async ({ page }) => {
  // Its own answers, so the lock does not reach other tests that share this server.
  let tries = 0;
  await page.route("**/api/staff/login", (route) => {
    tries += 1;
    return tries < 5
      ? route.fulfill({ status: 401, json: { code: "wrong_pin", retryAfter: 0 } })
      : route.fulfill({ status: 429, json: { code: "locked", retryAfter: 60 } });
  });
  await page.goto("/staff");
  await enter(page, "1111");
  await expect(page.getByText("Wrong PIN")).toBeVisible();
  for (let i = 0; i < 4; i++) {
    await enter(page, "1111");
    await expect.poll(() => tries).toBe(i + 2);
  }
  await expect(page.getByText(/Too many tries\. Wait \d+ seconds/)).toBeVisible();
  await expect(button(page, "Enter")).toBeDisabled();
  await expect(button(page, "1")).toBeDisabled();
});

test("shows the booth's state and takes a test shot", async ({ page, request }) => {
  await signIn(page);
  const { photo_count: before } = await status(request);
  const value = (name: string) => page.getByRole("definition").and(page.getByLabel(name, { exact: true }));
  await expect(value("Camera")).toHaveText("Connected");
  await expect(value("Battery")).toHaveText("100%");
  await expect(value("Free storage")).toHaveText(/GB/);
  await expect(value("Photos")).toHaveText(String(before));
  await button(page, "Test shot").click();
  await expect(value("Photos")).toHaveText(String(before + 1), { timeout: 10_000 });
  const newest = page.getByRole("listitem").first();
  await expect(newest.getByText("Staff")).toBeVisible();
  const picture = newest.getByRole("img");
  await expect.poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(100);
});

test("shows the last error, and Reconnect brings the camera back", async ({ page, request }) => {
  await signIn(page);
  await simulate(request, "offline");
  await button(page, "Reconnect camera").click();
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("The camera is not connected.").first()).toBeVisible();
  await simulate(request, "ok");
  await button(page, "Reconnect camera").click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({ timeout: 4_000 });
});

test("returns to the booth after a minute without a touch", async ({ page }) => {
  await page.clock.install();
  await signIn(page);
  await page.clock.runFor(50_000);
  await button(page, "Test shot").click();
  await page.clock.runFor(50_000);
  await expect(page.getByRole("heading", { name: "Staff", exact: true })).toBeVisible();
  await page.clock.runFor(11_000);
  await expect(button(page, "Touch to start")).toBeVisible();
});

const tab = (page: Page, name: string) => page.getByRole("tab", { name });
const slide = (page: Page, name: string, times: number, key = "ArrowRight") =>
  page.getByRole("slider", { name, exact: true }).press(key).then(async () => {
    for (let i = 1; i < times; i++) await page.getByRole("slider", { name, exact: true }).press(key);
  });

/** The average brightness of the middle of a saved photo. */
const middle = (page: Page, jpeg: Buffer) =>
  page.evaluate(
    async (base64) => {
      const image = await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${base64}`)).blob());
      const context = new OffscreenCanvas(1, 1).getContext("2d")!;
      context.drawImage(image, image.width / 4, image.height / 8, 50, 50, 0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
    },
    jpeg.toString("base64"),
  );

test("changes the camera settings, and Undo drops unsaved ones", async ({ page, request }) => {
  await signIn(page);
  await tab(page, "Camera").click();
  await button(page, "ISO: brighter").click();
  await button(page, "Undo").click();
  await expect(page.getByRole("group", { name: "ISO" }).getByRole("status")).toHaveText("200");
  await button(page, "ISO: brighter").click();
  await button(page, "Aperture: darker").click();
  await button(page, "Shutter: brighter").click();
  await button(page, "Brightness: brighter").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect(await settings(request)).toEqual({
    exposure: { shutter: "1/100", aperture: "f/6.4", iso: "250" },
    brightness: 10,
    filters: [],
  });
});

const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const box = (page: Page, name: string) => page.getByRole("textbox", { name: `${name} value`, exact: true });

async function pick(page: Page, name: string, option: string) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
}

test("copies a whole Fujifilm recipe", async ({ page, request }) => {
  await signIn(page);
  await tab(page, "Filters").click();
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Classic Kodak");
  await pick(page, "Film Simulation", "Classic Chrome");
  await pick(page, "Dynamic Range", "DR400");
  await pick(page, "Grain Effect", "Strong");
  await pick(page, "WB", "Shade");
  for (const [name, value] of [
    ["WB Red", "-1"],
    ["WB Blue", "+2"],
    ["Highlight", "-2"],
    ["Shadow", "+1"],
    ["Color", "+4"],
    ["Sharpness", "-1"],
    ["Noise Reduction/ High ISO NR", "-4"],
    ["Exposure Compensation", "0.7"],
  ]) {
    await box(page, name).fill(value);
    await box(page, name).press("Enter");
  }
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).filters).toMatchObject([
    {
      name: "Classic Kodak", film: "classic-chrome", dynamic_range: 400, grain: 40, chrome: "off", wb: "shade",
      red: -1, green: 0, blue: 2, highlight: -2, shadow: 1, saturation: 40, sharpness: -1, noise: -4, brightness: 35,
    },
  ]);
  await page.screenshot({ path: "test-results/screens/recipe.png" });

  await button(page, "Reset all").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).filters).toMatchObject([
    { name: "Classic Kodak", film: "as-shot", dynamic_range: 100, grain: 0, wb: "auto", blue: 0, noise: 0, brightness: 0 },
  ]);
});

test("a typed value that is not valid is explained and never used", async ({ page }) => {
  await signIn(page);
  await tab(page, "Filters").click();
  await button(page, "Add filter").click();
  await box(page, "WB Red").fill("3");
  await box(page, "WB Red").fill("12");
  await expect(page.getByText("Use -9 to 9")).toBeVisible();
  await expect(box(page, "WB Red")).toHaveAttribute("aria-invalid", "true");
  await box(page, "WB Red").fill("1.5");
  await expect(page.getByText("Use a whole number")).toBeVisible();
  await box(page, "Shadow").focus();
  await expect(box(page, "WB Red")).toHaveValue("+3"); // back to the last valid value
  await expect(slider(page, "WB Red")).toHaveValue("3");
});

test.describe("on a touchscreen", () => {
  test.use({ hasTouch: true });

  test("a double tap or double click sets a slider back to 0", async ({ page }) => {
    await signIn(page);
    await tab(page, "Filters").click();
    await button(page, "Add filter").click();
    const track = page.locator("[data-slot=slider]").first();
    const { x, y, width, height } = (await track.boundingBox())!;
    const [right, middle] = [x + width * 0.9, y + height / 2];
    await page.mouse.click(right, middle);
    await expect(slider(page, "WB Red")).not.toHaveValue("0"); // one click only moves it
    await page.waitForTimeout(500);
    await page.mouse.dblclick(right, middle);
    await expect(slider(page, "WB Red")).toHaveValue("0");
    await page.waitForTimeout(500);
    await page.touchscreen.tap(right, middle);
    await expect(slider(page, "WB Red")).not.toHaveValue("0");
    await page.waitForTimeout(500);
    await page.touchscreen.tap(right, middle);
    await page.touchscreen.tap(right, middle);
    await expect(slider(page, "WB Red")).toHaveValue("0");
    await page.waitForTimeout(300);
    await expect(slider(page, "WB Red")).toHaveValue("0");
  });
});

test("says so when settings cannot be saved", async ({ page }) => {
  await signIn(page);
  await tab(page, "Camera").click();
  await button(page, "ISO: brighter").click();
  await page.route("**/api/staff/settings", (route) =>
    route.fulfill({ status: 409, json: { code: "busy", message: "A photo is being taken. Try again." } }),
  );
  await button(page, "Save").click();
  await expect(page.getByText("Not saved. A photo is being taken. Try again.")).toBeVisible();
  await expect(button(page, "Save")).toBeEnabled();
});

test("a new filter and the brightness reach the guest's saved photo", async ({ page, request }) => {
  await signIn(page);
  await tab(page, "Filters").click();
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("");
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await slide(page, "WB Red", 2);
  await slide(page, "WB Blue", 4, "ArrowLeft");
  await slide(page, "Color", 1, "Home"); // no color
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).filters).toMatchObject([{ name: "Party", red: 2, green: 0, blue: -4 }]);
  await tab(page, "Camera").click();
  for (let i = 0; i < 4; i++) await button(page, "Brightness: brighter").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  await button(page, "Back to booth").click();

  await button(page, "Touch to start").click();
  await reviewing(page);
  await button(page, "Party").click();
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [photo] = await photos(request);
  expect(photo.filter).toMatch(/^custom-/);
  const before = await middle(page, readFileSync(`${mine().data}/photos/${photo.id}/original.jpg`));
  const after = await middle(page, await filteredPhoto(request, photo.id));
  expect(Math.max(...after) - Math.min(...after)).toBeLessThanOrEqual(4);
  const luma = ([r, g, b]: number[]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
  expect(luma(after)).toBeGreaterThan(luma(before) * 1.15);

  // Deleting it takes it away from guests.
  await signIn(page);
  await tab(page, "Filters").click();
  await button(page, "Delete Party").click();
  await button(page, "Save").click();
  await expect.poll(async () => (await settings(request)).filters).toEqual([]);
});

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  test(`staff screens fit ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/staff");
    await expect(pinPad(page)).toBeVisible();
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/pin-${width}.png` });
    await enter(page, "2468");
    await button(page, "Test shot").click();
    await expect(page.getByRole("listitem").first().getByRole("img")).toBeVisible({ timeout: 10_000 });
    await page.waitForTimeout(800);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/staff-${width}.png` });
    await tab(page, "Camera").click();
    await button(page, "Brightness: brighter").click();
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/camera-${width}.png` });
    await tab(page, "Filters").click();
    for (let i = 0; i < 20; i++) await button(page, "Add filter").click();
    await page.getByLabel("Name", { exact: true }).fill("Vintage Kodachrome"); // the longest name allowed
    await slide(page, "Warmth", 10);
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await expect(page.getByLabel("Name", { exact: true })).toBeInViewport({ ratio: 1 }); // all settings without scrolling
    await expect(box(page, "Dark edges")).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: `test-results/screens/filters-${width}.png` });
    await button(page, "Save").click();
    await expect(button(page, "Undo")).toHaveCount(0);
    await button(page, "Back to booth").click();
    await button(page, "Touch to start").click();
    await reviewing(page);
    await page.waitForTimeout(800);
    await expectFits(page);
    await expect(button(page, "Original")).toBeInViewport({ ratio: 1 });
    const photo = (await page.locator("canvas").boundingBox())!;
    expect(photo.height).toBeGreaterThan(height / 2); // the filters leave room for the photo
    await page.screenshot({ path: `test-results/screens/review-custom-${width}.png` });
    const longest = button(page, "Vintage Kodachrome");
    await longest.click(); // the last one, a swipe away
    await expect(longest).toHaveAttribute("aria-pressed", "true");
    await expect(longest).toBeInViewport({ ratio: 1 });
    expect(await longest.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.screenshot({ path: `test-results/screens/review-last-${width}.png` });
  });
}
