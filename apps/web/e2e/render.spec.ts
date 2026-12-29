import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import ts from "typescript";
import { mine, test } from "./booth";

/** Serves the real renderer to a blank page, so no test page ships with the app. */
async function openRenderer(page: Page) {
  await page.route("**/__render/*", (route) => {
    const name = new URL(route.request().url()).pathname.split("/").pop();
    const source = readFileSync(`lib/${name}.ts`, "utf8");
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
    });
    return route.fulfill({ contentType: "text/javascript", body: outputText });
  });
  await page.goto("/");
}

function render(page: Page, options: { width: number; height: number; filters: string[] }) {
  return page.evaluate(async ({ width, height, filters }) => {
    const load = (name: string) => import(`/__render/${name}`);
    const { createRenderer } = await load("render");
    const { FILTERS } = await load("filters");
    const source = new OffscreenCanvas(width, height);
    const context = source.getContext("2d")!;
    context.fillStyle = "rgb(200, 80, 40)";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "rgb(0, 0, 255)";
    context.fillRect(0, 0, width / 8, height / 8); // marks the top left corner
    const image = source.transferToImageBitmap();
    const renderer = createRenderer(document.createElement("canvas"));
    const results = [];
    for (const filter of filters) {
      renderer.draw(image, FILTERS.find((known: { id: string }) => known.id === filter));
      const jpeg = await createImageBitmap(await renderer.toJpeg());
      const out = new OffscreenCanvas(jpeg.width, jpeg.height).getContext("2d")!;
      out.drawImage(jpeg, 0, 0);
      const pixel = (x: number, y: number) =>
        [...out.getImageData(jpeg.width * x, jpeg.height * y, 1, 1).data].slice(0, 3);
      results.push({ filter, width: jpeg.width, height: jpeg.height, middle: pixel(0.5, 0.5), corner: pixel(0.05, 0.05) });
    }
    renderer.destroy();
    return results;
  }, options);
}

test("filters change the photo and Original does not", async ({ page }) => {
  await openRenderer(page);
  const filters = ["none", "vivid", "warm", "mono", "vintage", "polaroid", "grain", "cinematic"];
  const results = await render(page, { width: 600, height: 400, filters });
  const [none, ...others] = results;
  [200, 80, 40].forEach((value, i) => expect(Math.abs(none.middle[i] - value)).toBeLessThanOrEqual(2));
  expect(none.corner[2]).toBeGreaterThan(200); // not upside down or mirrored
  for (const { filter, middle } of others) {
    const change = Math.max(...middle.map((value, i) => Math.abs(value - none.middle[i])));
    expect(change, filter).toBeGreaterThan(4);
  }
  const [r, g, b] = results.find((result) => result.filter === "mono")!.middle;
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(2);
});

test("a full-size photo stays large enough to print", async ({ page }) => {
  await openRenderer(page);
  const [result] = await render(page, { width: 6240, height: 4160, filters: ["warm"] });
  expect(result.width).toBeGreaterThanOrEqual(3600);
  expect(result.height).toBeGreaterThanOrEqual(2400);
});

test("a 25 MB photo passes through the app unchanged", async ({ request }) => {
  const id = randomUUID();
  const origin = { origin: mine().web };
  expect((await request.post("/api/capture", { data: { id }, headers: origin })).status()).toBe(200);
  const original = await (await request.get(`/api/photos/${id}/original`)).body();
  // A JPEG decoder ignores what follows the end marker, so padding makes a valid 25 MB file.
  const large = Buffer.concat([original, Buffer.alloc(25_000_000 - original.length, 7)]);
  const saved = await request.put(`/api/photos/${id}/filtered?filter=mono`, { data: large, headers: origin });
  expect(saved.status()).toBe(200);
  const stored = readFileSync(`${mine().data}/photos/${id}/filtered.jpg`);
  const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
  expect(sha(stored)).toBe(sha(large));
  expect(sha(original)).toBe(sha(readFileSync(`${mine().data}/photos/${id}/original.jpg`)));
});
