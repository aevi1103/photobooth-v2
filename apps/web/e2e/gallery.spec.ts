import { randomUUID } from "node:crypto";
import { type APIRequestContext, expect, type Page } from "@playwright/test";
import {
  button,
  enter,
  expectFits,
  mine,
  printedPaper,
  ready,
  showEvent,
  signIn,
  test,
  watchPrinting,
} from "./booth";

test.beforeEach(({ request }) => ready(request));

async function takePhoto(request: APIRequestContext) {
  const id = randomUUID();
  const taken = await request.post(`${mine().camera}/capture`, { data: { id, kind: "guest" } });
  expect(taken.status()).toBe(200);
  return id;
}

async function openGallery(page: Page) {
  await page.goto("/gallery");
  await enter(page, "2468");
  await expect(page.getByRole("heading", { name: "Gallery" })).toBeVisible();
}

const tile = (page: Page, id: string) => page.locator(`[data-id="${id}"]`);

async function chooseEvent(page: Page, name: RegExp) {
  await page.getByRole("combobox", { name: "Event" }).last().click();
  await page.getByRole("option", { name }).click();
}

test("the gallery needs the PIN, and Back returns to the booth", async ({ page }) => {
  await page.goto("/gallery");
  await expect(page.getByRole("heading", { name: "Staff PIN" })).toBeVisible();
  await signIn(page);
  await page.getByRole("link", { name: "Gallery" }).click();
  await expect(page.getByRole("heading", { name: "Gallery" })).toBeVisible();
  await button(page, "Back").click();
  await expect(page).toHaveURL("/");
});

test("photos stay with their event, and staff can move them", async ({ page, request }) => {
  const earlier = `Earlier ${randomUUID()}`;
  await showEvent(request, { title: earlier });
  const first = await takePhoto(request);
  await showEvent(request, { title: `Later ${randomUUID()}` });
  const second = await takePhoto(request);

  await openGallery(page);
  await expect(tile(page, second)).toBeVisible();
  await expect(tile(page, first)).toHaveCount(0);
  await expectFits(page, 32);

  await tile(page, second).getByRole("checkbox").click();
  await expect(page.getByText("1 selected")).toBeVisible();
  await button(page, "Move to event").click();
  await chooseEvent(page, new RegExp(earlier));
  await button(page, "Move").click();
  await expect(page.getByText("No photos here yet")).toBeVisible();
  await chooseEvent(page, new RegExp(earlier));
  await expect(tile(page, first)).toBeVisible();
  await expect(tile(page, second)).toBeVisible();
});

test("a right click downloads or prints that photo", async ({ page, request }) => {
  await watchPrinting(page);
  await showEvent(request, { title: `Menu ${randomUUID()}` });
  const other = await takePhoto(request);
  const id = await takePhoto(request);
  await openGallery(page);
  await expect(tile(page, other)).toBeVisible();

  await tile(page, id).click({ button: "right" });
  const downloading = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: "Download" }).click();
  expect((await downloading).suggestedFilename()).toBe(`photo-${id}.jpg`);

  await tile(page, id).click({ button: "right" });
  await page.getByRole("menuitem", { name: "Print" }).click();
  expect(await printedPaper(page)).toEqual([432, 288]);
});

test.describe("on a touchscreen", () => {
  // Without the fly-in, so that the finger lands on the photo.
  test.use({ hasTouch: true, contextOptions: { reducedMotion: "reduce" } });

  test("a long press opens only the menu, a tap opens the photo", async ({ page, request }) => {
    await showEvent(request, { title: `Touch ${randomUUID()}` });
    const id = await takePhoto(request);
    await openGallery(page);
    const box = (await tile(page, id).boundingBox())!;
    const point = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    const touch = await page.context().newCDPSession(page);
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point] });
    await expect(page.getByRole("menu")).toBeVisible();
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.getByRole("menuitem", { name: "Print" })).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    await page.keyboard.press("Escape");
    await expect(page.getByRole("menu")).toHaveCount(0);
    await tile(page, id).tap();
    await expect(page.getByRole("dialog")).toBeVisible();
  });
});

test("a phone shows photos in two columns", async ({ page, request }) => {
  const event = `Phone ${randomUUID()}`;
  await showEvent(request, { title: event });
  const ids = [await takePhoto(request), await takePhoto(request)];
  await page.setViewportSize({ width: 390, height: 844 });
  await openGallery(page);
  await chooseEvent(page, new RegExp(event));
  const places = async () =>
    Promise.all(ids.map(async (id) => (await tile(page, id).boundingBox())!));
  await expect
    .poll(async () => {
      const [a, b] = await places();
      return Math.abs(a.x - b.x) > a.width && Math.max(a.width, b.width) < 195;
    })
    .toBe(true);
});
