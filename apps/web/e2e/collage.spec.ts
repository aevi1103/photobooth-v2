import { expect, type Page } from "@playwright/test";
import {
  button,
  expectFits,
  mine,
  photos,
  resetSettings,
  reviewing,
  settings,
  signIn,
  simulate,
  status,
  test,
} from "./booth";

test.beforeEach(async ({ request }) => {
  await simulate(request, "ok");
  await expect.poll(async () => (await status(request)).connected, { timeout: 10_000 }).toBe(true);
  await resetSettings(request);
});

const tab = (page: Page, name: string) => page.getByRole("tab", { name, exact: true });

/** Pixels of a saved photo, at parts of its width and height. */
const pixels = (page: Page, id: string, points: [number, number][]) =>
  page.evaluate(
    async ({ id, points }) => {
      const image = await createImageBitmap(
        await (await fetch(`/api/photos/${id}/original`)).blob(),
      );
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      return points.map(([x, y]) =>
        [...context.getImageData(image.width * x, image.height * y, 1, 1).data].slice(0, 3),
      );
    },
    { id, points },
  );
const near = (color: number[], wanted: number[]) =>
  color.every((value, i) => Math.abs(value - wanted[i]) <= 6);

test("staff set up a collage, a guest takes it, and staff print it", async ({ page, request }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.addInitScript(() => {
    window.print = () => window.top!.postMessage("printed");
    window.addEventListener(
      "message",
      ({ data }) => data === "printed" && document.body.setAttribute("data-printed", ""),
    );
  });
  await signIn(page);
  await tab(page, "Event").click();
  await page.getByLabel("Title", { exact: true }).fill("Ana & Ben");
  await tab(page, "Collage").click();
  await button(page, "Collage").click();
  await button(page, "3").click();
  await page.getByRole("combobox", { name: "Frame design", exact: true }).click();
  await page.getByRole("option", { name: "Film strip", exact: true }).click();
  await page.getByLabel("Border (mm) value", { exact: true }).fill("5");
  await page.getByLabel("Color code", { exact: true }).fill("#c70036");
  await page.waitForTimeout(500);
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/collage-setting.png" });
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).collage).toEqual({
    enabled: true,
    photos: 3,
    design: "film",
    border: 5,
    color: "#c70036",
  });

  const before = (await status(request)).photo_count;
  await page.goto("/");
  await expect(page.getByText("Ana & Ben")).toBeVisible();
  await button(page, "Touch to start").click();
  for (const number of [1, 2, 3])
    await expect(page.getByText(`Photo ${number} of 3`)).toBeVisible({ timeout: 15_000 });
  await reviewing(page);
  await expect(page.locator("canvas")).toBeVisible();
  expect((await status(request)).photo_count).toBe(before + 3);
  await button(page, "Mono").click();
  await page.waitForTimeout(1_000);
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/collage-review.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });

  const [collage] = await photos(request);
  expect(collage).toMatchObject({ kind: "collage", filter: "mono", width: 2400, height: 3600 }); // 4x6 inch at 600 dpi
  const [corner, left, right] = await pixels(page, collage.id, [
    [0.002, 0.002],
    [0.25, 0.1],
    [0.75, 0.1],
  ]);
  expect(near(corner, [199, 0, 54]), `${corner}`).toBe(true);
  expect(Math.max(...left) - Math.min(...left)).toBeLessThanOrEqual(4); // a photo in black and white
  expect(near(left, right)).toBe(true); // two of the same strip

  await signIn(page);
  await page
    .getByRole("button", { name: /^Collage taken at/ })
    .first()
    .click();
  const { width, height } = (await page
    .getByRole("img", { name: "Collage", exact: true })
    .boundingBox())!;
  expect(width / height).toBeCloseTo(2 / 3, 1);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/screens/collage-print.png" });
  await expect(page.getByRole("link", { name: "Download" })).toHaveAttribute(
    "href",
    `/api/photos/${collage.id}/original`,
  );
  await button(page, "Print").click();
  await expect(page.locator("body")).toHaveAttribute("data-printed", "");
  // What the printer gets: one page of 4x6 inches (288x432 points).
  const paper = await page.context().newPage();
  await paper.goto("/");
  await paper.setContent((await page.locator("iframe").getAttribute("srcdoc"))!);
  const pdf = (await paper.pdf({ preferCSSPageSize: true })).toString("latin1");
  expect(pdf.match(/\/MediaBox ?\[.*?\]/g)).toEqual([
    expect.stringMatching(/\[0 0 288(\.\d+)? 432(\.\d+)?\]/),
  ]);
  await paper.close();
  await button(page, "Close").click();
  await expect(button(page, "Print")).toHaveCount(0);
});

test("a photo that fails in the middle is taken again, the others stay", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const data = { ...(await settings(request)), collage: { enabled: true, photos: 2 } };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  const before = (await status(request)).photo_count;
  const look = page.waitForResponse("**/api/look");
  await page.goto("/");
  await look;
  await button(page, "Touch to start").click();
  await expect(page.getByText("Photo 2 of 2")).toBeVisible({ timeout: 15_000 });
  await simulate(request, "not_fired");
  await expect(page.getByRole("heading", { name: "Let's try that again" })).toBeVisible({
    timeout: 15_000,
  });
  await simulate(request, "ok");
  await button(page, "Try again").click();
  await expect(page.getByText("Photo 2 of 2")).toBeVisible();
  await reviewing(page);
  expect((await status(request)).photo_count).toBe(before + 2);
});
