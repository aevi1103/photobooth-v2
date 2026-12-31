import { type APIRequestContext, test as base, expect, type Page } from "@playwright/test";
import { PAGE_GROUPS, type StaffPageName } from "../features/staff/constants/pages";

export const BOOTHS = 3;

export const booth = (index: number) => ({
  web: `http://localhost:${3010 + index}`,
  camera: `http://127.0.0.1:${8010 + index}`,
  data: `test-results/data-${index}`,
  database: `postgresql://booth@127.0.0.1:5434/booth_${index}`, // started by scripts/with-test-db.sh
});

/** The booth that belongs to the worker running this test. */
export const mine = () => booth(base.info().parallelIndex);

export const test = base.extend({
  baseURL: async ({}, provide) => provide(mine().web),
});

export const simulate = async (request: APIRequestContext, mode: string) =>
  expect((await request.post(`${mine().camera}/simulate`, { data: { mode } })).status()).toBe(204);

export const status = async (request: APIRequestContext) =>
  (await request.get(`${mine().camera}/status`)).json();

export const settings = async (request: APIRequestContext) =>
  (await (await request.get(`${mine().camera}/settings`)).json()).settings;

export const resetSettings = async (request: APIRequestContext) => {
  const exposure = { shutter: "1/125", aperture: "f/5.6", iso: "200" };
  const data = { exposure, brightness: 0, filters: [] }; // the rest has defaults
  // Refused while the previous test's photo is still being taken.
  await expect
    .poll(async () => (await request.put(`${mine().camera}/settings`, { data })).status())
    .toBe(200);
};

type EventText = { title: string; details?: string; image?: string | null };

/** Adds an event and shows it to guests. */
export async function showEvent(request: APIRequestContext, event: EventText) {
  const data = { date: "2027-06-05", ...event };
  const { id } = await (await request.post(`${mine().camera}/events`, { data })).json();
  expect((await request.put(`${mine().camera}/events/${id}/current`)).status()).toBe(200);
  return id as string;
}

export const PIN = "2468";

const savePin = async (request: APIRequestContext, pin: string) =>
  expect((await request.put(`${mine().camera}/staff-pin`, { data: { pin } })).status()).toBe(204);

async function stopEvent(request: APIRequestContext) {
  const { event } = await settings(request);
  if (event.id) await request.delete(`${mine().camera}/events/${event.id}/current`);
}

/** The photo as the guest left it. */
export const filteredPhoto = async (request: APIRequestContext, id: string) => {
  const response = await request.get(`${mine().camera}/photos/${id}/filtered`);
  expect(response.status()).toBe(200);
  return response.body();
};

/** The average brightness of the middle of a saved photo. */
export const middle = (page: Page, jpeg: Buffer) =>
  page.evaluate(async (base64) => {
    const image = await createImageBitmap(
      await (await fetch(`data:image/jpeg;base64,${base64}`)).blob(),
    );
    const context = new OffscreenCanvas(1, 1).getContext("2d")!;
    context.drawImage(image, image.width / 4, image.height / 8, 50, 50, 0, 0, 1, 1);
    return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3);
  }, jpeg.toString("base64"));

export const photos = async (request: APIRequestContext) =>
  (await request.get(`${mine().camera}/photos?limit=1`)).json();

export async function ready(request: APIRequestContext) {
  await simulate(request, "ok");
  await expect.poll(async () => (await status(request)).connected, { timeout: 10_000 }).toBe(true);
  await resetSettings(request);
  await stopEvent(request);
  await savePin(request, PIN);
}

export async function openBooth(page: Page) {
  const latestSettings = page.waitForResponse("**/api/look");
  await page.goto("/");
  await latestSettings;
}

/** Opens a page of the staff screen: first its group in the sidebar, then the page. */
export async function openPage(page: Page, name: StaffPageName) {
  const menu = page.getByRole("navigation", { name: "Staff pages" });
  const touch = (text: string) =>
    menu.getByRole("button", { name: new RegExp(`^${text}\\b`) }).click();
  const { name: group } = PAGE_GROUPS.find(({ pages }) => pages.some((each) => each === name))!;
  await touch(group);
  await touch(name);
}

export const newestPhoto = (page: Page) =>
  page.getByRole("list", { name: "Newest photos" }).getByRole("listitem").first();

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });

/** Everything fits without scrolling and every button is large enough for a finger. */
export async function expectFits(page: Page, minimum = 64) {
  await page.evaluate(() =>
    Promise.allSettled(
      document
        .getAnimations()
        .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity)
        .map(({ finished }) => finished),
    ),
  );
  const problems = await page.evaluate((minimum) => {
    const root = document.scrollingElement!;
    const found = [];
    if (root.scrollHeight > innerHeight || root.scrollWidth > innerWidth)
      found.push("page scrolls");
    for (const element of document.querySelectorAll("button")) {
      const box = element.getBoundingClientRect();
      const { left, top, right, bottom } = (
        element.closest("[data-scrolls]") ?? element
      ).getBoundingClientRect();
      const outside = left < 0 || top < 0 || right > innerWidth || bottom > innerHeight;
      if (box.height < minimum || box.width < minimum || outside) {
        found.push(`${element.textContent} ${JSON.stringify(box)}`);
      }
    }
    return found;
  }, minimum);
  expect(problems).toEqual([]);
}

/** Long enough for the countdowns of a collage. */
export const reviewing = (page: Page) =>
  expect(page.getByRole("heading", { name: "Pick a filter" })).toBeVisible({ timeout: 30_000 });

export async function enter(page: Page, pin: string) {
  for (const digit of pin) await button(page, digit).click();
  await button(page, "Enter").click();
}

export async function signIn(page: Page) {
  await page.goto("/staff");
  await enter(page, PIN);
  await expect(page.getByRole("heading", { name: "Staff", exact: true })).toBeVisible();
}

/** Call before the first page: printing only leaves a mark, so no print window opens. */
export const watchPrinting = (page: Page) =>
  page.context().addInitScript(() => {
    window.print = () => window.top!.postMessage("printed");
    window.addEventListener(
      "message",
      ({ data }) => data === "printed" && document.body.setAttribute("data-printed", ""),
    );
  });

/** Width and height in points (72 per inch) of the only page that the printer gets. */
export async function printedPaper(page: Page) {
  await expect(page.locator("body")).toHaveAttribute("data-printed", "");
  const paper = await page.context().newPage();
  await paper.goto("/");
  await paper.setContent((await page.locator("iframe").getAttribute("srcdoc"))!);
  const pdf = (await paper.pdf({ preferCSSPageSize: true })).toString("latin1");
  await paper.close();
  const pages = [...pdf.matchAll(/\/MediaBox ?\[0 0 ([\d.]+) ([\d.]+)\]/g)];
  expect(pages).toHaveLength(1);
  return pages[0].slice(1).map((points) => Math.round(Number(points)));
}

export const picture = (page: Page, width: number, height: number) =>
  page.evaluate(
    async ([width, height]) => {
      const canvas = new OffscreenCanvas(width, height);
      const context = canvas.getContext("2d")!;
      const gradient = context.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#f9a8d4");
      gradient.addColorStop(1, "#7c3aed");
      context.fillStyle = gradient;
      context.fillRect(0, 0, width, height);
      return [
        ...new Uint8Array(await (await canvas.convertToBlob({ type: "image/png" })).arrayBuffer()),
      ];
    },
    [width, height],
  );

export const guestPicture = (page: Page) => page.getByRole("img", { name: "Your photo" });

export const pickedFilter = (page: Page) => page.locator("p[aria-live]");

export async function pickFilter(page: Page, name: string) {
  for (let i = 0; i < 28 && (await pickedFilter(page).textContent()) !== name; i++)
    await button(page, "Next filter").click();
  await expect(pickedFilter(page)).toHaveText(name);
}

export const livePicture = (page: Page) => page.getByRole("img", { name: "Live picture" });

export const expectLivePicture = (page: Page) =>
  expect
    .poll(() => livePicture(page).evaluate((canvas: HTMLCanvasElement) => canvas.width))
    .toBe(1024);

export async function pick(page: Page, name: string, option: string) {
  await page.getByRole("combobox", { name, exact: true }).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(page.getByRole("option")).toHaveCount(0); // closed, so the next list is not mixed up with this one
}
