import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { PAGE_GROUPS } from "../features/staff/constants/pages";
import {
  button,
  enter,
  expectFits,
  filteredPhoto,
  guestPicture,
  livePicture,
  middle,
  mine,
  newestPhoto,
  openBooth,
  openPage,
  PIN,
  photos,
  pick,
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

const PLAIN = {
  color: "default",
  mode: "dark",
  heading_font: "figtree",
  body_font: "inter",
  radius: "medium",
  text_size: "medium",
};

const ZERO = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  warmth: 0,
  fade: 0,
  vignette: 0,
  grain: 0,
};

const pinPad = (page: Page) => page.getByRole("heading", { name: "Staff PIN" });

async function holdCorner(page: Page, ms: number) {
  await page.mouse.move(page.viewportSize()!.width - 20, 20);
  await page.mouse.down();
  await page.waitForTimeout(ms);
  await page.mouse.up();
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

test("Ctrl or Cmd + Shift + L opens the PIN pad", async ({ page }) => {
  for (const keys of ["Control+Shift+L", "Meta+Shift+L"]) {
    await page.goto("/");
    await expect(button(page, "Touch to start")).toBeVisible();
    await page.keyboard.press("Control+L");
    await page.keyboard.press("Shift+L");
    await expect(button(page, "Touch to start")).toBeVisible();
    await page.keyboard.press(keys);
    await expect(pinPad(page)).toBeVisible();
  }
});

test("while a guest picks a filter, only the shortcut opens the PIN pad", async ({ page }) => {
  await page.goto("/");
  await button(page, "Touch to start").click();
  await expect(button(page, "Done")).toBeVisible({ timeout: 15_000 });
  await holdCorner(page, 3_300);
  await expect(button(page, "Done")).toBeVisible();
  await page.keyboard.press("Control+Shift+L");
  await expect(pinPad(page)).toBeVisible();
});

test("the corner works on the host screen", async ({ page, request }) => {
  await simulate(request, "offline");
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Please get the host" })).toBeVisible({
    timeout: 15_000,
  });
  await holdCorner(page, 3_300);
  await expect(pinPad(page)).toBeVisible();
});

test("the number pad types the PIN, even with Num Lock off", async ({ page }) => {
  await page.goto("/staff");
  await expect(pinPad(page)).toBeVisible();
  await button(page, "2").click();
  for (const key of ["Numpad4", "Numpad6", "Numpad9", "Backspace", "Numpad8", "NumpadEnter"]) {
    await page.keyboard.press(key);
  }
  await expect(button(page, "Test shot")).toBeVisible();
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

test("staff change the PIN, and only the new one works", async ({ page }) => {
  await signIn(page);
  await openPage(page, "Staff PIN");
  await expect(page.getByText("Enter the current PIN")).toBeVisible();
  await expectFits(page);
  await enter(page, PIN);
  await enter(page, "9753");
  await enter(page, "9753");
  await expect(page.getByText("The staff PIN is changed.")).toBeVisible();

  await page.goto("/staff");
  for (const old of ["1357", PIN]) {
    await enter(page, old);
    await expect(page.getByText("Wrong PIN")).toBeVisible();
  }
  await enter(page, "9753");
  await expect(button(page, "Test shot")).toBeVisible();
});

test("shows the booth's state and takes a test shot", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Status");
  const { photo_count: before } = await status(request);
  const value = (name: string) =>
    page.getByText(name, { exact: true }).and(page.locator("dt")).locator("+ dd");
  await expect(value("Camera service")).toHaveText("Running");
  await expect(value("Camera")).toHaveText("Connected");
  await expect(value("Battery")).toHaveText("100%");
  await expect(value("Free storage")).toHaveText(/GB/);
  await expect(value("Photos")).toHaveText(String(before));
  await button(page, "Test shot").click();
  await expect(value("Photos")).toHaveText(String(before + 1), { timeout: 10_000 });
  await openPage(page, "Photos");
  const newest = newestPhoto(page);
  await expect(newest.getByText("Staff")).toBeVisible();
  const picture = newest.getByRole("img");
  await expect
    .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(100);
});

test("a photo opens as the guest left it, to print or download", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await watchPrinting(page);
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await pickFilter(page, "Mono");
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [{ id }] = await photos(request);

  await signIn(page);
  const tile = newestPhoto(page);
  const zoom = () => tile.getByRole("img").evaluate((image) => getComputedStyle(image).scale);
  expect(await zoom()).toBe("none");
  await tile.hover();
  await expect.poll(zoom).toBe("1.1");
  await tile.getByRole("button", { name: /^Photo taken at/ }).click();

  const photo = page.getByRole("img", { name: "Photo", exact: true });
  await expect
    .poll(() => photo.evaluate((image: HTMLImageElement) => image.naturalWidth))
    .toBeGreaterThan(1_000);
  await expectFits(page);
  const { width, height } = (await photo.boundingBox())!;
  expect(width / height).toBeCloseTo(3 / 2, 1);
  expect(width).toBeGreaterThan(800);
  const spread = await photo.evaluate((image: HTMLImageElement) => {
    const context = new OffscreenCanvas(1, 1).getContext("2d")!;
    context.drawImage(image, 0, 0, 1, 1);
    const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
    return Math.max(r, g, b) - Math.min(r, g, b);
  });
  expect(spread).toBeLessThanOrEqual(4); // black and white, as the guest chose
  await page.screenshot({ path: "test-results/screens/photo-dialog.png" });

  await expect(page.getByRole("link", { name: "Download" })).toHaveAttribute(
    "href",
    `/api/staff/photos/${id}/filtered`,
  );
  await button(page, "Print").click();
  expect(await printedPaper(page)).toEqual([432, 288]);
  await button(page, "Close").click();
  await expect(button(page, "Print")).toHaveCount(0);
});

test("shows the last error, and Reconnect brings the camera back", async ({ page, request }) => {
  await signIn(page);
  await expect(button(page, "Booth")).toBeVisible();
  await openPage(page, "Status");
  await simulate(request, "offline");
  await button(page, "Reconnect camera").click();
  await expect(page.getByText("Not connected", { exact: true })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByText("The camera is not connected.").first()).toBeVisible();
  await openPage(page, "Exposure");
  await expect(button(page, "Booth has a problem")).toBeVisible();
  await openPage(page, "Status");
  await simulate(request, "ok");
  await button(page, "Reconnect camera").click();
  await expect(page.getByText("Connected", { exact: true })).toBeVisible({ timeout: 4_000 });
});

test("the Logs tab tells what the camera service did", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await signIn(page);
  await openPage(page, "Logs");
  await expect(page.getByText(/^Running since /)).toBeVisible();
  await simulate(request, "offline");
  await button(page, "Reconnect camera").click();
  const newest = page.getByRole("log").getByRole("listitem").first();
  await expect(newest).toContainText("The camera is not connected.");
  await expect(newest).toContainText("warning");
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/logs.png" });

  await page.route("**/api/staff/{status,logs}", (route) => route.fulfill({ status: 503 }));
  await expect(button(page, "Status has a problem")).toBeVisible({ timeout: 10_000 });
  await expect(newest).toContainText("The camera is not connected."); // the last known log stays
  await openPage(page, "Status");
  const service = page.getByText("Camera service", { exact: true }).locator("+ dd");
  await expect(service).toHaveText("Not answering", { timeout: 10_000 });
});

test("the audit log keeps sign-ins and what staff changed", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/staff");
  await enter(page, "1111");
  await expect(page.getByText("Wrong PIN")).toBeVisible();
  await signIn(page);
  await openPage(page, "Countdown");
  await button(page, "Countdown: longer").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  await openPage(page, "Audit log");
  const entry = page.getByRole("log").getByRole("listitem");
  await expect(entry.nth(0)).toContainText("Settings changed");
  await expect(entry.nth(0)).toContainText("countdown: 3 → 4");
  await expect(entry.nth(1)).toContainText("Signed in");
  await expect(entry.nth(2)).toContainText("Wrong PIN");
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/audit.png" });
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

const slide = (page: Page, name: string, times: number, key = "ArrowRight") =>
  page
    .getByRole("slider", { name, exact: true })
    .press(key)
    .then(async () => {
      for (let i = 1; i < times; i++)
        await page.getByRole("slider", { name, exact: true }).press(key);
    });

test("changes the camera settings, and Undo drops unsaved ones", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Exposure");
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
    countdown: 3,
    orientation: "landscape",
    collage: {
      enabled: false,
      polaroid: false,
      polaroid_color: "#ffffff",
      photos: 3,
      full: false,
      columns: 0,
      design: "plain",
      border: 3,
      gap: 2,
      title: "",
      title_font: "theme",
      title_on_top: false,
      subtitle: "",
      subtitle_font: "caveat",
      text_size: 100,
      color: "#ffffff",
      background: null,
      framed: false,
      frame: null,
    },
    filters: [],
    hidden: [],
    default_filter: "none",
    event: { id: null, title: "", details: "", image: null },
    theme: PLAIN,
  });
});

test("the live picture follows the orientation before it is saved", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Orientation");
  const shape = async () => {
    const box = (await livePicture(page).boundingBox())!;
    return box.width / box.height;
  };
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await button(page, "Portrait").click();
    await button(page, "On its right side").click();
    await expect.poll(shape).toBeCloseTo(2 / 3, 1);
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/orientation-${width}.png` });
    await button(page, "Landscape").click();
    await expect.poll(shape).toBeCloseTo(3 / 2, 1);
    expect((await settings(request)).orientation).toBe("landscape");
  }
  await button(page, "Portrait").click();
  await button(page, "On its right side").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).orientation).toBe("portrait-right");
});

const slider = (page: Page, name: string) => page.getByRole("slider", { name, exact: true });
const box = (page: Page, name: string) =>
  page.getByRole("textbox", { name: `${name} value`, exact: true });

const dialog = (page: Page) => page.getByRole("dialog");
const saveFilter = async (page: Page) => {
  await dialog(page).getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog(page)).toHaveCount(0);
};
const row = (page: Page, name: string) => page.getByRole("row").filter({ has: button(page, name) });
const shown = (page: Page, name: string) => row(page, name).getByRole("checkbox");

test("copies a whole Fujifilm recipe", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Classic Kodak");
  await pick(page, "Film Simulation", "Classic Chrome");
  await pick(page, "Dynamic Range", "DR400");
  await pick(page, "Grain Effect", "Strong");
  await pick(page, "Grain Size", "Small");
  await pick(page, "Color Chrome FX Blue", "Weak");
  await pick(page, "WB", "Shade");
  for (const [name, value] of [
    ["WB Red", "-1"],
    ["WB Blue", "+2"],
    ["Highlight", "-2"],
    ["Shadow", "+1"],
    ["Color", "+4"],
    ["Sharpness", "-1"],
    ["Noise Reduction/ High ISO NR", "-4"],
    ["Clarity", "+3"],
    ["Exposure Compensation", "0.7"],
  ]) {
    await box(page, name).fill(value);
    await box(page, name).press("Enter");
  }
  await page.screenshot({ path: "test-results/screens/recipe.png" });
  await saveFilter(page);
  expect((await settings(request)).filters).toMatchObject([
    {
      name: "Classic Kodak",
      film: "classic-chrome",
      dynamic_range: 400,
      grain: 40,
      grain_size: "small",
      chrome: "off",
      chrome_blue: "weak",
      wb: "shade",
      red: -1,
      green: 0,
      blue: 2,
      highlight: -2,
      shadow: 1,
      saturation: 40,
      sharpness: -1,
      noise: -4,
      clarity: 3,
      brightness: 35,
    },
  ]);

  await row(page, "Classic Kodak").click();
  await button(page, "Reset all").click();
  await saveFilter(page);
  expect((await settings(request)).filters).toMatchObject([
    {
      name: "Classic Kodak",
      film: "as-shot",
      dynamic_range: 100,
      grain: 0,
      wb: "auto",
      blue: 0,
      noise: 0,
      clarity: 0,
      chrome_blue: "off",
      grain_size: "large",
      brightness: 0,
    },
  ]);
});

test("a typed value that is not valid is explained and never used", async ({ page }) => {
  await signIn(page);
  await openPage(page, "Filters");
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
    await openPage(page, "Filters");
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
  await openPage(page, "Exposure");
  await button(page, "ISO: brighter").click();
  await page.route("**/api/staff/settings", (route) =>
    route.fulfill({
      status: 409,
      json: { code: "busy", message: "A photo is being taken. Try again." },
    }),
  );
  await button(page, "Save").click();
  await expect(page.getByText("Not saved. A photo is being taken. Try again.")).toBeVisible();
  await expect(button(page, "Save")).toBeEnabled();
});

test("a new filter and the brightness reach the guest's saved photo", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("");
  await expect(button(page, "Save")).toBeDisabled();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await slide(page, "WB Red", 2);
  await slide(page, "WB Blue", 4, "ArrowLeft");
  await slide(page, "Glare", 2);
  await slide(page, "Color", 1, "Home"); // no color
  await saveFilter(page);
  expect((await settings(request)).filters).toMatchObject([
    { name: "Party", red: 2, green: 0, blue: -4, glare: 10 },
  ]);
  await openPage(page, "Exposure");
  for (let i = 0; i < 4; i++) await button(page, "Brightness: brighter").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  await button(page, "Back to booth").click();

  await button(page, "Touch to start").click();
  await reviewing(page);
  await pickFilter(page, "Party");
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
  await openPage(page, "Filters");
  await row(page, "Party").click();
  await button(page, "Delete Party").click();
  await button(page, "Save").click();
  await expect.poll(async () => (await settings(request)).filters).toEqual([]);
});

test("staff choose which filters guests get at this event", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await saveFilter(page);
  await expect(page.getByText("9 of 9 filters on")).toBeVisible();
  await expect(shown(page, "Original")).toBeDisabled(); // the photo without a filter is always offered
  await expect(shown(page, "Original")).toBeChecked();
  await shown(page, "Vivid").click();
  await expect(dialog(page)).toHaveCount(0); // the checkbox does not open the row
  await expect(shown(page, "Vivid")).not.toBeChecked();
  await expect(page.getByText("8 of 9 filters on")).toBeVisible();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).hidden).toEqual(["vivid"]);

  const all = page.getByRole("checkbox", { name: "All filters" });
  await all.click(); // some are off, so this turns all on
  await expect(page.getByText("9 of 9 filters on")).toBeVisible();
  await all.click();
  await expect(page.getByText("1 of 9 filters on")).toBeVisible();
  await shown(page, "Party").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);

  await button(page, "Back to booth").click();
  await button(page, "Touch to start").click();
  await reviewing(page);
  for (const name of ["Original", "Party", "Original"]) {
    await expect(pickedFilter(page)).toHaveText(name);
    await button(page, "Next filter").click();
  }
});

test("guests start with the event's default filter", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await saveFilter(page);
  const choice = page.getByRole("combobox", { name: "Default filter" });
  await expect(choice).toContainText("Original");
  await pick(page, "Default filter", "Mono");
  await shown(page, "Mono").click();
  await expect(choice).toContainText("Original"); // guests cannot start with a filter that is off
  await shown(page, "Mono").click();
  await expect(choice).toContainText("Mono");
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  await button(page, "Back to booth").click();

  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(pickedFilter(page)).toHaveText("Mono");
  await pickFilter(page, "Vivid");
  await button(page, "Retake").click();
  await reviewing(page);
  await expect(pickedFilter(page)).toHaveText("Mono");
  await button(page, "Done").click(); // without touching a filter
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  const [photo] = await photos(request);
  expect(photo.filter).toBe("mono");
  const color = await middle(page, await filteredPhoto(request, photo.id));
  expect(Math.max(...color) - Math.min(...color)).toBeLessThanOrEqual(4);
});

test("a row's menu sets the default filter", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  const choice = page.getByRole("combobox", { name: "Default filter" });
  const item = page.getByRole("menuitem", { name: "Set as default" });
  await row(page, "Original").click({ button: "right" });
  await expect(item).toBeDisabled(); // it is the default already
  await page.keyboard.press("Escape");
  await expect(item).toHaveCount(0);

  await shown(page, "Mono").click();
  await row(page, "Mono").click({ button: "right" });
  await item.click();
  await expect(choice).toContainText("Mono");
  await expect(shown(page, "Mono")).toBeChecked(); // guests cannot start with a filter that is off
  await expect(dialog(page)).toHaveCount(0); // the menu does not open the row
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect(await settings(request)).toMatchObject({ default_filter: "mono", hidden: [] });
});

test("an open filter can be made the default, and Cancel takes that back", async ({
  page,
  request,
}) => {
  await signIn(page);
  await openPage(page, "Filters");
  const choice = page.getByRole("combobox", { name: "Default filter" });
  const setDefault = dialog(page).getByRole("button", { name: "Set as default" });
  await shown(page, "Mono").click();
  for (const last of ["Cancel", "Save"]) {
    await row(page, "Mono").click();
    await setDefault.click();
    await expect(dialog(page).getByRole("button", { name: "Default filter" })).toBeDisabled();
    await expect(dialog(page).getByRole("checkbox", { name: "Guests can pick it" })).toBeChecked();
    await expectFits(page);
    await page.screenshot({ path: "test-results/screens/filter-default.png" });
    await dialog(page).getByRole("button", { name: last, exact: true }).click();
    await expect(dialog(page)).toHaveCount(0);
    await expect(choice).toContainText(last === "Cancel" ? "Original" : "Mono");
  }
  expect(await settings(request)).toMatchObject({ default_filter: "mono", hidden: [] });
});

test("a row's menu opens and deletes a filter", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await saveFilter(page);
  const item = (name: string) => page.getByRole("menuitem", { name });
  await row(page, "Mono").click({ button: "right" });
  await expect(item("Open")).toBeVisible();
  await expect(item("Delete")).toHaveCount(0); // built in
  await page.keyboard.press("Escape");
  await expect(item("Open")).toHaveCount(0);

  await row(page, "Party").click({ button: "right" });
  await page.screenshot({ path: "test-results/screens/filter-menu-custom.png" });
  await item("Open").click();
  await expect(dialog(page).getByLabel("Name", { exact: true })).toHaveValue("Party");
  await dialog(page).getByRole("button", { name: "Cancel", exact: true }).click();
  await row(page, "Party").click({ button: "right" });
  await item("Delete").click();
  await expect(row(page, "Party")).toHaveCount(0);
  await expect(dialog(page)).toHaveCount(0);
  await button(page, "Save").click();
  await expect.poll(async () => (await settings(request)).filters).toEqual([]);
});

test("a default filter at the end of the list is in front", async ({ page, request }) => {
  const filters = Array.from({ length: 12 }, (_, i) => ({
    id: `custom-${10000000 + i}`,
    name: `Custom ${i + 1}`,
    ...ZERO,
  }));
  const data = { ...(await settings(request)), filters, default_filter: filters[11].id };
  expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
  await page.setViewportSize({ width: 1280, height: 800 });
  await openBooth(page);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await expect(pickedFilter(page)).toHaveText("Custom 12");
  await expect(guestPicture(page)).toBeInViewport({ ratio: 1 });
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/review-default.png" });
});

test("every filter has a preview, and a row opens it", async ({ page, request }) => {
  await signIn(page);
  await button(page, "Test shot").click();
  await expect(newestPhoto(page).getByRole("img")).toBeVisible({
    timeout: 10_000,
  });
  await expect(button(page, "Test shot")).toBeEnabled(); // a photo that comes later loads the table again
  await openPage(page, "Filters");
  const color = (name: string) =>
    row(page, name)
      .locator("canvas")
      .evaluate((canvas: HTMLCanvasElement) => {
        const [r, g, b, a] = canvas
          .getContext("2d")!
          .getImageData(canvas.width / 2, canvas.height / 4, 1, 1).data;
        return a && Math.max(r, g, b) - Math.min(r, g, b);
      });
  await expect.poll(() => color("Original")).toBeGreaterThan(20);
  expect(await color("Mono")).toBeLessThanOrEqual(4);

  const large = page.locator("[data-slot=tooltip-content] canvas");
  await row(page, "Mono").hover();
  await expect(large).toBeVisible();
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/filter-tooltip.png" });
  await expect(large).toBeVisible();
  await row(page, "Mono").click({ button: "right" });
  await expect(large).toHaveCount(0); // the menu takes its place
  await page.waitForTimeout(300);
  await page.screenshot({ path: "test-results/screens/filter-menu.png" });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);

  await row(page, "Mono").click();
  await expect(
    dialog(page).getByRole("img", { name: "Newest photo with these settings" }),
  ).toBeVisible();
  await expect(slider(page, "WB Red")).toHaveCount(0); // built in, so nothing to set but on and off
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/filter-built-in.png" });
  await dialog(page).getByRole("checkbox", { name: "Guests can pick it" }).click();
  await saveFilter(page);
  expect((await settings(request)).hidden).toEqual(["mono"]);
});

test("Cancel in the dialog drops what was changed there", async ({ page }) => {
  await signIn(page);
  await openPage(page, "Filters");
  await shown(page, "Vivid").click();
  await button(page, "Add filter").click();
  await page.getByLabel("Name", { exact: true }).fill("Party");
  await button(page, "Cancel").click();
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, "Party")).toHaveCount(0);
  await expect(shown(page, "Vivid")).not.toBeChecked(); // changed before, so still there
  await button(page, "Add filter").click();
  await page.keyboard.press("Escape");
  await expect(dialog(page)).toHaveCount(0);
  await expect(row(page, "Custom 1")).toHaveCount(0);
});

test("the start screen shows the event in its theme", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Events");
  await button(page, "Add event").click();
  await page.getByLabel("Name", { exact: true }).fill("Ana & Ben");
  await page.getByLabel("Date", { exact: true }).fill("2027-06-05");
  await page.getByLabel("Details", { exact: true }).fill("June 5, 2027\nThe Garden House");
  const upload = page.getByLabel("Choose image", { exact: true });
  await upload.setInputFiles({
    name: "notes.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a picture"),
  });
  await expect(page.getByText("Use a JPEG, PNG or WebP image.")).toBeVisible();
  const buffer = Buffer.from(await picture(page, 1500, 1000));
  await upload.setInputFiles({ name: "couple.png", mimeType: "image/png", buffer });
  await expect(page.getByRole("img", { name: "Event image" })).toBeVisible();
  await expect(page.getByText("Use a JPEG, PNG or WebP image.")).toHaveCount(0);
  await button(page, "Remove image").click();
  await button(page, "Save").click();
  await button(page, "Use this event").first().click();
  await expect(page.getByText("Current", { exact: true })).toBeVisible();

  await openPage(page, "Theme");
  await button(page, "Rose").click();
  await button(page, "Light").click();
  const html = page.locator("html");
  await expect(html).toHaveClass(/theme-color/); // shown at once
  await expect(html).not.toHaveClass(/dark/);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/screens/theme-light.png" });
  await button(page, "Undo").click();
  await expect(html).toHaveClass(/dark/);
  await expect(html).not.toHaveClass(/theme-color/);

  // Without an image, the live picture stays.
  await page.goto("/");
  await expect(page.getByText("Ana & Ben")).toBeVisible();
  await expect(livePicture(page)).toBeInViewport();
  await page.waitForTimeout(500);
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/event-text.png" });

  await signIn(page);
  await openPage(page, "Events");
  await button(page, "Edit Ana & Ben").first().click();
  await upload.setInputFiles({ name: "couple.png", mimeType: "image/png", buffer });
  await expect(page.getByRole("img", { name: "Event image" })).toBeVisible();
  await button(page, "Save").click();
  await expect(dialog(page)).toHaveCount(0);
  await openPage(page, "Theme");
  await button(page, "Rose").click();
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).theme).toEqual({ ...PLAIN, color: "#c70036" });

  const image = page.locator("img");
  for (const [width, height] of [
    [1280, 800],
    [1920, 1080],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(html).toHaveClass(/theme-color/);
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1500);
    await expect(page.getByText("The Garden House")).toBeInViewport({ ratio: 1 });
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/event-image-${width}.png` });
  }
  await button(page, "Touch to start").click();
  await expect(page.getByText("Ana & Ben")).toHaveCount(0); // only while waiting for a guest
  await reviewing(page);
  await page.screenshot({ path: "test-results/screens/review-rose.png" });
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  await expect(image).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole("timer")).toHaveText("Next photo in 5");
  await page.screenshot({ path: "test-results/screens/done-event.png" });
  await expect(button(page, "Touch to start")).toBeVisible({ timeout: 7_000 });
});

test("staff can pick any color", async ({ page, request }) => {
  await signIn(page);
  await openPage(page, "Theme");
  const primary = () =>
    page.evaluate(() => document.documentElement.style.getPropertyValue("--primary"));
  const code = page.getByLabel("Color code", { exact: true });
  await expect(code).toHaveValue("#fbfbf9"); // what the default looks like
  expect(await primary()).toBe("");

  await page.getByRole("slider", { name: "Hue" }).click(); // the middle: cyan
  const area = (await page.getByRole("slider", { name: "Color", exact: true }).boundingBox())!;
  await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2);
  await page.mouse.down();
  await page.mouse.move(area.x + area.width - 1, area.y + 1, { steps: 5 });
  await page.mouse.up();
  await expect.poll(primary).toMatch(/^#0[0-9a-f]f[0-9a-f]f[0-9a-f]$/);
  await expect(code).toHaveValue(await primary());
  await expect(button(page, "Default")).toHaveAttribute("aria-pressed", "false");

  const before = await primary();
  await code.fill("#ffcc0");
  await expect(page.getByText("Use 6 digits, like #c70036.")).toBeVisible();
  expect(await primary()).toBe(before);
  await code.fill("FFCC00");
  await expect.poll(primary).toBe("#ffcc00");
  await code.blur();
  await expect(code).toHaveValue("#ffcc00");
  await expectFits(page);
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/screens/theme-picker.png" });

  await button(page, "Default").click();
  await expect.poll(primary).toBe("");
  await code.fill("#ffcc00");
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).theme).toEqual({ ...PLAIN, color: "#ffcc00" });

  await page.goto("/");
  const start = button(page, "Touch to start").getByText("Touch to start");
  await expect(start).toHaveCSS("background-color", "rgb(255, 204, 0)");
  await expect(start).toHaveCSS("color", "rgb(0, 0, 0)");
});

test("staff set the countdown, and guests hear it", async ({ page, request }) => {
  await page.addInitScript(() => {
    const heard: number[] = [];
    Object.assign(window, { heard });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (when) {
      if (this.context.state === "running") heard.push(this.frequency.value);
      start.call(this, when);
    };
  });
  await signIn(page);
  await openPage(page, "Countdown");
  await expect(button(page, "Countdown: shorter")).toBeDisabled(); // 3 is the least
  await button(page, "Countdown: longer").click();
  await button(page, "Countdown: longer").click();
  await expectFits(page);
  await page.screenshot({ path: "test-results/screens/countdown-setting.png" });
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).countdown).toBe(5);

  const before = (await status(request)).photo_count;
  await openBooth(page);
  await button(page, "Touch to start").click();
  await expect(page.getByRole("timer")).toHaveText("5");
  expect((await status(request)).photo_count).toBe(before);
  await reviewing(page);
  const heard = await page.evaluate(() => (window as unknown as { heard: number[] }).heard);
  expect(heard).toHaveLength(6); // one a second, then a higher one with the photo
  expect(new Set(heard.slice(0, 5)).size).toBe(1);
  expect(heard[5]).toBeGreaterThan(heard[0]);
});

test("a missing event image never blocks the start screen", async ({ page, request }) => {
  await showEvent(request, { title: "Ana & Ben", image: "0b0e8c5a-6a39-4a52-9d9d-0a7c2f6f1a11" });
  await page.goto("/");
  await expect(page.getByText("Ana & Ben")).toBeVisible();
  await expect(page.locator("img")).toHaveCount(0);
  await button(page, "Touch to start").click();
  await reviewing(page);
  await button(page, "Done").click();
  await expect(page.getByRole("heading", { name: "Thank you!" })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator("img")).toHaveCount(0);
});

test("fonts, corners and text size reach the guests", async ({ page, request }) => {
  const online: string[] = [];
  page.on(
    "request",
    (sent) => !/^(blob:|data:|http:\/\/localhost)/.test(sent.url()) && online.push(sent.url()),
  );
  await signIn(page);
  await openPage(page, "Theme");
  await pick(page, "Heading font", "Great Vibes");
  await pick(page, "Text font", "Lora");
  await pick(page, "Corners", "None");
  await pick(page, "Guest text size", "Extra large");
  await page.waitForTimeout(500);
  await page.screenshot({ path: "test-results/screens/theme-fonts.png" });
  await button(page, "Save").click();
  await expect(button(page, "Undo")).toHaveCount(0);
  expect((await settings(request)).theme).toEqual({
    ...PLAIN,
    heading_font: "great-vibes",
    body_font: "lora",
    radius: "none",
    text_size: "extra-large",
  });

  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("style", /great-vibes/);
  await button(page, "Touch to start").click();
  await reviewing(page);
  const style = (name: string) =>
    page
      .getByText(name, { exact: true })
      .first()
      .evaluate((element) => {
        const { fontFamily, fontSize, borderRadius } = getComputedStyle(element);
        return { fontFamily, fontSize, borderRadius };
      });
  const heading = await style("Pick a filter");
  expect(heading.fontFamily).toMatch(/^"?Great Vibes/);
  expect(heading.fontSize).toBe("39px"); // 30 x 1.3
  const done = await style("Done");
  expect(done.fontFamily).toMatch(/^"?Lora/);
  expect(done.borderRadius).toBe("0px");
  expect(
    await page.evaluate(() =>
      [...document.fonts]
        .filter((f) => f.status === "loaded")
        .map((f) => f.family)
        .join(),
    ),
  ).toMatch(/Great Vibes/);
  expect(online).toEqual([]); // fonts come with the app, so the booth needs no internet
});

for (const [heading_font, body_font] of [
  ["montserrat", "poppins"], // the widest
  ["great-vibes", "playfair-display"],
]) {
  test(`everything fits with ${heading_font} in the largest size`, async ({ page, request }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const png = Buffer.from(await picture(page, 600, 900));
    const { id } = await (
      await request.post(`${mine().camera}/event-images`, { data: png })
    ).json();
    const theme = { ...PLAIN, heading_font, body_font, radius: "large", text_size: "extra-large" };
    await showEvent(request, {
      title: "Wonderful ".repeat(6),
      details: "A long line of details ".repeat(8),
      image: id,
    });
    const data = { ...(await settings(request)), theme };
    expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
    const shot = async (name: string) => {
      await page.waitForTimeout(500);
      await expectFits(page);
      await page.screenshot({ path: `test-results/screens/large-${heading_font}-${name}.png` });
    };
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("style", new RegExp(heading_font));
    const label = button(page, "Touch to start").getByText("Touch to start");
    await expect(label).toBeInViewport({ ratio: 1 });
    await shot("start");
    await button(page, "Touch to start").click();
    await reviewing(page);
    await shot("review");
    await button(page, "Done").click();
    await expect(page.getByRole("heading", { name: "Thank you!" })).toBeInViewport({
      ratio: 1,
      timeout: 15_000,
    });
    await shot("done");
    await signIn(page);
    for (const name of ["Exposure", "Filters", "Events", "Theme", "Capture mode"] as const) {
      await openPage(page, name);
      if (name === "Exposure") await button(page, "Brightness: brighter").click(); // shows Undo and Save
      await shot(name.toLowerCase());
    }
    await openPage(page, "Filters");
    await button(page, "Add filter").click();
    await expect(dialog(page).getByRole("button", { name: "Save", exact: true })).toBeInViewport({
      ratio: 1,
    });
    await shot("filter");
  });
}

test("the longest event text still leaves room for the button", async ({ page, request }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  const event = {
    title: "Wonderful ".repeat(6),
    details: `${"A long line of details ".repeat(8)}\n\n\n\nend`,
  };
  const png = Buffer.from(await picture(page, 600, 900));
  for (const withImage of [false, true]) {
    const upload = () => request.post(`${mine().camera}/event-images`, { data: png });
    const image = withImage ? (await (await upload()).json()).id : null;
    await showEvent(request, { ...event, image });
    await page.goto("/");
    if (image)
      await expect
        .poll(() => page.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBe(600);
    await expect(page.getByText("Wonderful").first()).toBeInViewport({ ratio: 1 });
    await expect(button(page, "Touch to start").getByText("Touch to start")).toBeInViewport({
      ratio: 1,
    });
    await page.waitForTimeout(500);
    await page.screenshot({
      path: `test-results/screens/event-long-${image ? "image" : "text"}.png`,
    });
  }
});

test("typing keeps the staff screen open", async ({ page }) => {
  await page.clock.install();
  await signIn(page);
  await openPage(page, "Events");
  await button(page, "Add event").click();
  await page.getByLabel("Name", { exact: true }).focus();
  await page.clock.runFor(50_000);
  await page.keyboard.type("Ana");
  await page.clock.runFor(50_000);
  await expect(page.getByLabel("Name", { exact: true })).toHaveValue("Ana");
});

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  test(`staff screens fit ${width}x${height}`, async ({ page, request }) => {
    const filters = Array.from({ length: 19 }, (_, i) => ({
      id: `custom-${10000000 + i}`,
      name: `Custom ${i + 1}`,
      ...ZERO,
    }));
    const data = { ...(await settings(request)), filters };
    expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
    await page.setViewportSize({ width, height });
    await page.goto("/staff");
    await expect(pinPad(page)).toBeVisible();
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/pin-${width}.png` });
    await enter(page, "2468");
    await button(page, "Test shot").click();
    await expect(newestPhoto(page).getByRole("img")).toBeVisible({
      timeout: 10_000,
    });
    await page.waitForTimeout(800);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/staff-${width}.png` });
    await openPage(page, "Staff PIN");
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/staff-pin-${width}.png` });
    await openPage(page, "Exposure");
    await button(page, "Brightness: brighter").click();
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/camera-${width}.png` });
    await openPage(page, "Filters");
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/filters-${width}.png` });
    await button(page, "Add filter").click();
    await page.getByLabel("Name", { exact: true }).fill("Vintage Kodachrome"); // the longest name allowed
    await slide(page, "Warmth", 10);
    await page.waitForTimeout(1_000);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/filter-${width}.png` });
    await box(page, "Glare").scrollIntoViewIfNeeded();
    await expect(box(page, "Glare")).toBeInViewport({ ratio: 1 });
    const fixed = [
      dialog(page).getByRole("img", { name: "Newest photo with these settings" }),
      dialog(page).getByRole("button", { name: "Save", exact: true }),
    ];
    for (const part of fixed) await expect(part).toBeInViewport({ ratio: 1 }); // only the settings scroll
    await page.screenshot({ path: `test-results/screens/filter-scrolled-${width}.png` });
    await saveFilter(page);
    await expect(button(page, "Add filter")).toHaveCount(0); // 20 is the limit
    for (const name of ["Events", "Theme"] as const) {
      await openPage(page, name);
      await page.waitForTimeout(500);
      await expectFits(page);
      await page.screenshot({ path: `test-results/screens/${name.toLowerCase()}-${width}.png` });
    }
    await openPage(page, "Events");
    await button(page, "Add event").click();
    await page.waitForTimeout(500);
    await expectFits(page);
    await page.screenshot({ path: `test-results/screens/event-dialog-${width}.png` });
    await button(page, "Cancel").click();
    await button(page, "Back to booth").click();
    await button(page, "Touch to start").click();
    await reviewing(page);
    await page.waitForTimeout(800);
    await expectFits(page);
    await expect(pickedFilter(page)).toHaveText("Original");
    const photo = (await guestPicture(page).boundingBox())!;
    expect(photo.height).toBeGreaterThan(height / 2); // the texts and buttons leave room for the photo
    await page.screenshot({ path: `test-results/screens/review-custom-${width}.png` });
    await button(page, "Previous filter").click(); // the last one
    await expect(pickedFilter(page)).toHaveText("Vintage Kodachrome"); // the longest name
    await expect(pickedFilter(page)).toBeInViewport({ ratio: 1 });
    await expect(guestPicture(page)).toBeInViewport({ ratio: 1 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: `test-results/screens/review-last-${width}.png` });
  });
}

const ALL_PAGES = PAGE_GROUPS.flatMap(({ pages }) => [...pages]);

for (const [width, height] of [
  [1280, 800],
  [1920, 1080],
]) {
  for (const compact of [false, true]) {
    test(`every staff page fits ${width}x${height}${compact ? ", compact" : ""}`, async ({
      page,
      request,
    }) => {
      const collage = { enabled: true, photos: 3 };
      const data = { ...(await settings(request)), collage, orientation: "portrait" };
      expect((await request.put(`${mine().camera}/settings`, { data })).status()).toBe(200);
      await page.setViewportSize({ width, height });
      await signIn(page);
      await button(page, "Test shot").click();
      await expect(newestPhoto(page).getByRole("img")).toBeVisible({ timeout: 10_000 });
      if (compact) await page.getByRole("checkbox", { name: "Compact" }).click();
      await openPage(page, "Countdown");
      await button(page, "Countdown: longer").click();
      for (const name of ALL_PAGES) {
        await openPage(page, name);
        await page.waitForTimeout(700);
        await expectFits(page, compact ? 48 : 64);
        await expect(button(page, "Save")).toBeVisible();
        const file = `page-${name.toLowerCase()}-${width}${compact ? "-compact" : ""}.png`;
        await page.screenshot({ path: `test-results/screens/${file}` });
        const cut = await page
          .getByRole("region", { name, exact: true })
          .evaluate((region) => region.scrollWidth - region.clientWidth);
        expect(cut).toBeLessThanOrEqual(0);
      }
    });
  }
}

test("the booth remembers compact mode, and only the staff screen is smaller", async ({ page }) => {
  const rootSize = () => page.evaluate(() => getComputedStyle(document.documentElement).fontSize);
  await signIn(page);
  await page.getByRole("checkbox", { name: "Compact" }).click();
  expect(await rootSize()).toBe("12.8px");
  await button(page, "Back to booth").click();
  await expect(button(page, "Touch to start")).toBeVisible();
  expect(await rootSize()).toBe("16px");
  await signIn(page);
  await expect(page.getByRole("checkbox", { name: "Compact" })).toBeChecked();
  expect(await rootSize()).toBe("12.8px");
});

for (const [shape, imageWidth, imageHeight] of [
  ["landscape", 1800, 1200],
  ["portrait", 1200, 1800],
  ["square", 1500, 1500],
] as const) {
  test(`a ${shape} event image is shown whole, in its own shape`, async ({ page, request }) => {
    await signIn(page);
    await openPage(page, "Events");
    await button(page, "Add event").click();
    const file = Buffer.from(await picture(page, imageWidth, imageHeight));
    await page
      .getByLabel("Choose image")
      .setInputFiles({ name: "event.png", mimeType: "image/png", buffer: file });
    const chosen = page.getByRole("img", { name: "Event image" });
    await expect(chosen).toBeVisible();
    for (const [width, height] of [
      [1280, 800],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      const box = (await chosen.boundingBox())!;
      expect(box.width / box.height).toBeCloseTo(imageWidth / imageHeight, 1);
      await expectFits(page);
      await page.screenshot({ path: `test-results/screens/event-${shape}-dialog-${width}.png` });
    }

    const id = (await chosen.getAttribute("src"))!.split("/").pop()!;
    await showEvent(request, { title: "Ana & Ben", details: "Welcome to our party", image: id });
    await openBooth(page);
    const image = page.locator(`img[src$="${id}"]`);
    for (const [width, height] of [
      [1280, 800],
      [1920, 1080],
    ]) {
      await page.setViewportSize({ width, height });
      await expect(image).toBeInViewport({ ratio: 1 });
      const size = await image.evaluate(({ clientWidth, clientHeight }) => ({
        width: clientWidth,
        height: clientHeight,
      }));
      expect(size.width / size.height).toBeCloseTo(imageWidth / imageHeight, 1);
      const fillsHeight = size.height > height - 100;
      const fillsWidth = size.width > width * 0.5;
      expect(fillsHeight || fillsWidth).toBe(true);
      const right = await image.evaluate((element) => element.getBoundingClientRect().right);
      const text = (await page.getByText("Welcome to our party").boundingBox())!;
      expect(text.x).toBeGreaterThan(right);
      await expectFits(page);
      await page.screenshot({ path: `test-results/screens/event-${shape}-${width}.png` });
    }
  });
}
