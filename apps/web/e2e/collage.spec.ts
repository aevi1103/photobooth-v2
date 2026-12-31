import { expect, type Page } from "@playwright/test";
import {
  button,
  expectFits,
  filteredPhoto,
  guestPicture,
  middle,
  mine,
  openBooth,
  openPage,
  photos,
  pick,
  pickedFilter,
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
  await watchPrinting(page);
  await showEvent(request, { title: "Ana & Ben" });
  await signIn(page);
  await openPage(page, "Capture mode");
  await button(page, "Collage").click();
  await page.getByLabel("Photos value", { exact: true }).fill("3");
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
    polaroid: false,
    polaroid_color: "#ffffff",
    photos: 3,
    full: false,
    columns: 0,
    design: "film",
    border: 5,
    gap: 2,
    title: "",
    title_font: "theme",
    title_on_top: false,
    subtitle: "",
    subtitle_font: "caveat",
    text_size: 100,
    color: "#c70036",
    background: null,
    framed: false,
    frame: null,
  });

  const data = { ...(await settings(request)), default_filter: "mono" };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);

  const before = (await status(request)).photo_count;
  await page.goto("/");
  await expect(page.getByText("Ana & Ben")).toBeVisible();
  await button(page, "Touch to start").click();
  for (const number of [1, 2, 3])
    await expect(page.getByText(`Photo ${number} of 3`)).toBeVisible({ timeout: 15_000 });
  await reviewing(page);
  await expect(guestPicture(page)).toBeVisible();
  expect((await status(request)).photo_count).toBe(before + 3);
  await expect(pickedFilter(page)).toHaveText("Mono"); // the default filter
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

  const newest = async () => (await request.get(`${mine().camera}/photos?limit=4`)).json();
  await expect
    .poll(async () => (await newest()).map(({ filter }: { filter: string }) => filter), {
      timeout: 30_000,
    })
    .toEqual(["mono", "mono", "mono", "mono"]);
  for (const { id, kind } of await newest()) {
    if (kind === "collage") continue;
    const color = await middle(page, await filteredPhoto(request, id));
    expect(Math.max(...color) - Math.min(...color)).toBeLessThanOrEqual(4);
  }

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
  expect(await printedPaper(page)).toEqual([288, 432]);
  await button(page, "Close").click();
  await expect(button(page, "Print")).toHaveCount(0);
});

test("a full print holds more photos in the suggested grid", async ({ page, request }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await showEvent(request, { title: "Ana & Ben" });
  await signIn(page);
  await openPage(page, "Capture mode");
  await button(page, "Collage").click();
  const count = page.getByLabel("Photos value", { exact: true });
  await button(page, "Full 4x6").click();
  const design = page.getByRole("combobox", { name: "Frame design", exact: true });
  await design.click();
  await page.getByRole("option", { name: "Polaroid", exact: true }).click();
  for (const photos of [6, 12]) {
    await count.fill(String(photos));
    await count.press("Enter");
    await page.waitForTimeout(500);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/collage-polaroid-${photos}.png` });
  }
  await design.click();
  await page.getByRole("option", { name: "Plain", exact: true }).click();
  for (const photos of [2, 12, 5]) {
    await count.fill(String(photos));
    await count.press("Enter");
    await page.waitForTimeout(500);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/collage-full-setting-${photos}.png` });
  }
  await expect(page.getByRole("combobox", { name: "Grid columns" })).toContainText("Auto (2)");
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).collage).toMatchObject({ photos: 5, full: true, columns: 0 });

  await openBooth(page);
  await button(page, "Touch to start").click();
  await expect(page.getByText("Photo 5 of 5")).toBeVisible({ timeout: 60_000 });
  await reviewing(page);
  await expect(guestPicture(page)).toBeVisible();
  await page.waitForTimeout(1_000);
  await page.screenshot({ path: "test-results/screens/collage-full-review.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [collage] = await photos(request);
  expect(collage).toMatchObject({ kind: "collage", width: 2400, height: 3600 });
  const [left, middleOfLast, right] = await pixels(page, collage.id, [
    [0.1, 0.72],
    [0.5, 0.72],
    [0.9, 0.72],
  ]);
  for (const color of [left, right]) expect(near(color, [255, 255, 255]), `${color}`).toBe(true);
  expect(near(middleOfLast, [255, 255, 255]), `${middleOfLast}`).toBe(false);
});

test("guests get polaroids on a full print", async ({ page, request }) => {
  test.setTimeout(90_000);
  await showEvent(request, { title: "Ana & Ben" });
  const collage = { enabled: true, photos: 4, full: true, design: "polaroid", color: "#c70036" };
  const data = { ...(await settings(request)), collage };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(guestPicture(page)).toBeVisible();
  await page.waitForTimeout(1_000);
  await page.screenshot({ path: "test-results/screens/collage-polaroid-review.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [saved] = await photos(request);
  expect(saved).toMatchObject({ kind: "collage", width: 2400, height: 3600 });
  const [corner, photo] = await pixels(page, saved.id, [
    [0.002, 0.002],
    [0.25, 0.15],
  ]);
  expect(near(corner, [199, 0, 54]), `${corner}`).toBe(true);
  expect(near(photo, [255, 255, 255]), `${photo}`).toBe(false);
});

test("one photo is printed as a polaroid", async ({ page, request }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await showEvent(request, { title: "Ana & Ben" });
  await signIn(page);
  await openPage(page, "Capture mode");
  await button(page, "Polaroid").click();
  await page.getByLabel("Caption", { exact: true }).fill("Best day ever...");
  const size = page.getByLabel("Text size (%) value", { exact: true });
  await size.fill("60");
  await size.press("Enter");
  await expect(page.getByLabel("Color code", { exact: true })).toHaveValue("#ffffff");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/screens/polaroid-single-white.png" });
  await page.getByLabel("Color code", { exact: true }).fill("#c70036");
  await page.waitForTimeout(500);
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/polaroid-single-setting.png" });
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).collage).toMatchObject({
    enabled: false,
    polaroid: true,
    polaroid_color: "#c70036",
    color: "#ffffff",
    subtitle: "Best day ever...",
    text_size: 60,
  });

  const before = (await status(request)).photo_count;
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(guestPicture(page)).toBeVisible();
  expect((await status(request)).photo_count).toBe(before + 1);
  await page.waitForTimeout(1_000);
  await page.screenshot({ path: "test-results/screens/polaroid-single-review.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [saved] = await photos(request);
  expect(saved).toMatchObject({ kind: "collage", width: 2400, height: 3600 });
  const [corner, footer, photo] = await pixels(page, saved.id, [
    [0.002, 0.002],
    [0.05, 0.95],
    [0.5, 0.3],
  ]);
  for (const color of [corner, footer]) expect(near(color, [199, 0, 54]), `${color}`).toBe(true);
  expect(near(photo, [199, 0, 54]), `${photo}`).toBe(false);
});

for (const onTop of [false, true]) {
  test(`a strip has its title ${onTop ? "above" : "below"} the photos and a subtitle`, async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page);
    await openPage(page, "Capture mode");
    await button(page, "Collage").click();
    const count = page.getByLabel("Photos value", { exact: true });
    await count.fill(onTop ? "3" : "4");
    await count.press("Enter");
    if (onTop) await button(page, "Title on top").click();
    await page.getByLabel("Title", { exact: true }).fill(onTop ? "Blair" : "KARLA");
    await pick(page, "Title font", onTop ? "Great Vibes" : "Playfair Display");
    await page.getByLabel("Subtitle", { exact: true }).fill("Will you be my bridesmaid?");
    await pick(page, "Subtitle font", onTop ? "Great Vibes" : "Caveat");
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/strip-text-setting-${onTop}.png` });
    await button(page, "Save").click();
    await expect(button(page, "Undo")).toHaveCount(0);

    await openBooth(page);
    await button(page, "Touch to start").click();
    await expect(page.getByText(onTop ? "Photo 3 of 3" : "Photo 4 of 4")).toBeVisible({
      timeout: 45_000,
    });
    await reviewing(page);
    await expect(guestPicture(page)).toBeVisible();
    await page.waitForTimeout(1_000);
    await page.screenshot({ path: `test-results/screens/strip-text-review-${onTop}.png` });
    await button(page, "Done").click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({
      timeout: 15_000,
    });
    const [saved] = await photos(request);
    const [top] = await pixels(page, saved.id, [[0.05, 0.04]]);
    expect(near(top, [255, 255, 255]), `${top}`).toBe(onTop);
  });
}

test("a photo that fails in the middle is taken again, the others stay", async ({
  page,
  request,
}) => {
  test.setTimeout(60_000);
  const data = { ...(await settings(request)), collage: { enabled: true, photos: 2 } };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  const before = (await status(request)).photo_count;
  await openBooth(page);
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

test("staff choose a background photo, and both strips are printed on it", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await showEvent(request, { title: "Ana & Ben" });
  await signIn(page);
  await openPage(page, "Capture mode");
  await button(page, "Collage").click();
  await page.getByRole("combobox", { name: "Frame design", exact: true }).click();
  await page.getByRole("option", { name: "Film strip", exact: true }).click();
  await page.getByRole("combobox", { name: "Background", exact: true }).click();
  await page.getByRole("option", { name: "Photo", exact: true }).click();
  await expect(page.getByLabel("Color code", { exact: true })).toHaveCount(0);
  const buffer = Buffer.from(await picture(page, 1200, 3600));
  await page
    .getByLabel("Choose image", { exact: true })
    .setInputFiles({ name: "flowers.png", mimeType: "image/png", buffer });
  await expect(button(page, "Remove image")).toBeVisible();
  await page.waitForTimeout(1_000);
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/collage-background.png" });
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).collage.background).toMatch(/^[0-9a-f-]{36}$/);

  const takeCollage = async () => {
    await page.goto("/");
    await button(page, "Touch to start").click();
    await reviewing(page);
    await button(page, "Done").click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({
      timeout: 15_000,
    });
    const [{ id }] = await photos(request);
    return pixels(page, id, [
      [0.002, 0.002],
      [0.502, 0.002],
      [0.498, 0.998],
      [0.998, 0.998],
    ]);
  };
  const [pink, violet] = [
    [249, 168, 212],
    [124, 58, 237],
  ];
  const wanted = [pink, pink, violet, violet];
  for (const [i, color] of (await takeCollage()).entries())
    expect(near(color, wanted[i]), `${i}: ${color}`).toBe(true);

  await page.route("**/api/event-image/*", (route) => route.abort());
  for (const color of await takeCollage())
    expect(near(color, [255, 255, 255]), `${color}`).toBe(true);
});

const greenFrame = (page: Page, white: boolean) =>
  page.evaluate(async (white) => {
    const canvas = new OffscreenCanvas(800, 1200);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#00a040";
    context.fillRect(0, 0, 800, 1200);
    context.fillStyle = "#ffffff";
    for (const x of [50, 450]) {
      for (const y of [50, 400, 750]) {
        if (white) context.fillRect(x, y, 300, 300);
        else context.clearRect(x, y, 300, 300);
      }
    }
    return [
      ...new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer()),
    ];
  }, white);

const opacities = (page: Page, id: string, columns: number[]) =>
  page.evaluate(
    async ({ id, columns }) => {
      const image = await createImageBitmap(await (await fetch(`/api/event-image/${id}`)).blob());
      const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
      context.drawImage(image, 0, 0);
      return columns.map((x) => context.getImageData(x, 200, 1, 1).data[3]);
    },
    { id, columns },
  );

for (const white of [false, true]) {
  test(`guests' photos go into the ${white ? "white" : "transparent"} boxes of a frame`, async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await signIn(page);
    await openPage(page, "Capture mode");
    await button(page, "Frame").click();
    await page.getByLabel("Choose image", { exact: true }).setInputFiles({
      name: "frame.png",
      mimeType: "image/png",
      buffer: Buffer.from(await greenFrame(page, white)),
    });
    await expect(page.getByText("6 photo boxes found")).toBeVisible();
    await page.getByLabel("Photos value", { exact: true }).fill("3");
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/collage-frame-${white}.png` });
    await button(page, "Save").click();
    await expect(button(page, "Undo")).toHaveCount(0);
    const { collage: saved, orientation } = await settings(request);
    const { frame } = saved;
    expect(frame).toMatchObject({ boxes: 6, photos: 3, orientation: "auto" });
    expect(orientation).toBe("portrait");
    expect(await opacities(page, frame.image, [140, 160])).toEqual([255, 0]);

    await openBooth(page);
    await button(page, "Touch to start").click();
    await expect(page.getByText("Photo 3 of 3")).toBeVisible({ timeout: 15_000 });
    await reviewing(page);
    await button(page, "Done").click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({
      timeout: 15_000,
    });
    const [collage] = await photos(request);
    expect(collage).toMatchObject({ kind: "collage", width: 2400, height: 3600 });
    const boxes = [50, 400, 750].flatMap((y) =>
      [50, 450].map((x): [number, number] => [(x + 100) / 800, (y + 100) / 1200]),
    );
    const [corner, between, ...inside] = await pixels(page, collage.id, [
      [0.01, 0.01],
      [0.5, 0.5],
      ...boxes,
    ]);
    for (const color of [corner, between]) expect(near(color, [0, 160, 64]), `${color}`).toBe(true);
    for (const color of inside) {
      expect(near(color, [0, 160, 64]), `${color}`).toBe(false);
      expect(near(color, [255, 255, 255]), `${color}`).toBe(false);
    }
    for (const row of [0, 2, 4])
      expect(near(inside[row], inside[row + 1]), `row ${row / 2}`).toBe(true);
  });
}

const wideFrame = (page: Page) =>
  page.evaluate(async () => {
    const canvas = new OffscreenCanvas(1200, 800);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#00a040";
    context.fillRect(0, 0, 1200, 800);
    context.fillStyle = "#c70036";
    context.fillRect(0, 0, 40, 800);
    context.fillRect(1160, 0, 40, 800);
    for (const x of [60, 450, 840]) context.clearRect(x, 400, 300, 300);
    return [
      ...new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer()),
    ];
  });

test("a landscape frame gives a whole landscape print, and turns the camera", async ({
  page,
  request,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 800 });
  await watchPrinting(page);
  const upright = { ...(await settings(request)), orientation: "portrait" };
  expect((await request.put(`${mine().camera}/settings`, { data: upright })).status()).toBe(200);
  await signIn(page);
  await openPage(page, "Capture mode");
  await button(page, "Frame").click();
  await page.getByLabel("Choose image", { exact: true }).setInputFiles({
    name: "frame.png",
    mimeType: "image/png",
    buffer: Buffer.from(await wideFrame(page)),
  });
  await expect(button(page, "Auto (Landscape)")).toBeVisible();
  const sample = page.getByRole("img", { name: "Sample" });
  await expect(sample).toHaveAttribute("width", "1200");
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/frame-landscape-${width}.png` });
  }
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).orientation).toBe("landscape");

  await button(page, "Portrait").click();
  await expect(sample).toHaveAttribute("width", "800");
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  const turned = await settings(request);
  expect(turned.orientation).toBe("portrait");
  expect(turned.collage.frame.orientation).toBe("portrait");
  await button(page, "Auto (Landscape)").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);

  await openBooth(page);
  await button(page, "Touch to start").click();
  await expect(page.getByText("Photo 3 of 3")).toBeVisible({ timeout: 15_000 });
  await reviewing(page);
  await page.waitForTimeout(1_000);
  await page.screenshot({ path: "test-results/screens/frame-landscape-review.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [collage] = await photos(request);
  expect(collage).toMatchObject({ kind: "collage", width: 3600, height: 2400 });
  const [left, right, between, ...inside] = await pixels(page, collage.id, [
    [0.01, 0.5],
    [0.99, 0.5],
    [0.5, 0.2],
    [0.15, 0.65],
    [0.5, 0.65],
    [0.85, 0.65],
  ]);
  for (const color of [left, right]) expect(near(color, [199, 0, 54]), `${color}`).toBe(true);
  expect(near(between, [0, 160, 64]), `${between}`).toBe(true);
  for (const color of inside) {
    expect(near(color, [0, 160, 64]), `${color}`).toBe(false);
    expect(near(color, [255, 255, 255]), `${color}`).toBe(false);
  }

  await signIn(page);
  await page
    .getByRole("button", { name: /^Collage taken at/ })
    .first()
    .click();
  await button(page, "Print").click();
  expect(await printedPaper(page)).toEqual([432, 288]);
});
