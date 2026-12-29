import { expect, type Page } from "@playwright/test";
import { button, expectFits, simulate, status, test } from "./booth";

test.beforeEach(async ({ request }) => {
  await simulate(request, "ok");
  await expect.poll(async () => (await status(request)).connected, { timeout: 10_000 }).toBe(true);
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
  });
}
