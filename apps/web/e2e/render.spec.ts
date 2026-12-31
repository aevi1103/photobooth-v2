import { createHash, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import ts from "typescript";
import { filteredPhoto, mine, ready, test } from "./booth";

test.beforeEach(({ request }) => ready(request));

/** Serves the real renderer to a blank page, so no test page ships with the app. */
async function openRenderer(page: Page) {
  await page.route("**/__render/**", (route) => {
    const name = new URL(route.request().url()).pathname.replace("/__render/", "");
    const source = readFileSync(`${name}.ts`, "utf8");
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
    const { createRenderer } = await load("features/filters/lib/render");
    const { FILTERS } = await load("features/filters/constants/filters");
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
      renderer.draw(
        image,
        FILTERS.find((known: { id: string }) => known.id === filter),
      );
      const jpeg = await createImageBitmap(await renderer.toJpeg());
      const out = new OffscreenCanvas(jpeg.width, jpeg.height).getContext("2d")!;
      out.drawImage(jpeg, 0, 0);
      const pixel = (x: number, y: number) =>
        [...out.getImageData(jpeg.width * x, jpeg.height * y, 1, 1).data].slice(0, 3);
      results.push({
        filter,
        width: jpeg.width,
        height: jpeg.height,
        middle: pixel(0.5, 0.5),
        corner: pixel(0.05, 0.05),
      });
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
  for (const [i, value] of [200, 80, 40].entries())
    expect(Math.abs(none.middle[i] - value)).toBeLessThanOrEqual(2);
  expect(none.corner[2]).toBeGreaterThan(200); // not upside down or mirrored
  for (const { filter, middle } of others) {
    const change = Math.max(...middle.map((value, i) => Math.abs(value - none.middle[i])));
    expect(change, filter).toBeGreaterThan(4);
  }
  const [r, g, b] = results.find((result) => result.filter === "mono")!.middle;
  expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(2);
});

/** Draws a gray ramp, a hard edge, a red patch and a blue patch with one look, and reads them back. */
function measure(page: Page, look: object) {
  return page.evaluate(async (look) => {
    const load = (name: string) => import(`/__render/${name}`);
    const { createRenderer } = await load("features/filters/lib/render");
    const source = new OffscreenCanvas(1100, 300);
    const context = source.getContext("2d")!;
    for (let i = 0; i <= 10; i++) {
      context.fillStyle = `rgb(${i * 25.5}, ${i * 25.5}, ${i * 25.5})`;
      context.fillRect(i * 100, 0, 100, 100);
    }
    context.fillStyle = "rgb(100, 100, 100)";
    context.fillRect(0, 100, 550, 100);
    context.fillStyle = "rgb(130, 130, 130)";
    context.fillRect(550, 100, 550, 100);
    context.fillStyle = "rgb(200, 30, 30)";
    context.fillRect(0, 200, 550, 100);
    context.fillStyle = "rgb(30, 90, 200)";
    context.fillRect(550, 200, 550, 100);
    const canvas = document.createElement("canvas");
    const renderer = createRenderer(canvas);
    const identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    renderer.draw(source.transferToImageBitmap(), {
      rows: identity,
      vignette: 0,
      grain: 0,
      ...look,
    });
    const out = new OffscreenCanvas(1100, 300).getContext("2d")!;
    out.drawImage(canvas, 0, 0);
    const rgb = (x: number, y: number) => [...out.getImageData(x, y, 1, 1).data].slice(0, 3);
    const at = (x: number, y: number) => out.getImageData(x, y, 1, 1).data[0];
    const result = {
      ramp: Array.from({ length: 11 }, (_, i) => at(i * 100 + 50, 50)),
      edge: at(550, 150) - at(549, 150),
      red: rgb(500, 250),
      blue: rgb(600, 250),
      left: rgb(100, 150),
      right: rgb(1090, 150),
    };
    renderer.destroy();
    return result;
  }, look);
}

test("highlight, shadow and dynamic range bend only their part of the photo", async ({ page }) => {
  await openRenderer(page);
  const plain = await measure(page, {});
  for (const [i, value] of plain.ramp.entries())
    expect(Math.abs(value - i * 25.5)).toBeLessThanOrEqual(1);
  const tone = (change: object) =>
    measure(page, { tone: { highlight: 0, shadow: 0, range: 0, ...change } });
  const highlight = await tone({ highlight: -2 });
  expect(highlight.ramp[7]).toBeLessThan(plain.ramp[7] - 5);
  expect(Math.abs(highlight.ramp[1] - plain.ramp[1])).toBeLessThanOrEqual(2);
  const shadow = await tone({ shadow: 1 });
  expect(shadow.ramp[3]).toBeLessThan(plain.ramp[3] - 2);
  expect(Math.abs(shadow.ramp[9] - plain.ramp[9])).toBeLessThanOrEqual(2);
  const range = await tone({ range: 1 });
  expect(range.ramp[9]).toBeLessThan(plain.ramp[9] - 5);
  expect(Math.abs(range.ramp[5] - plain.ramp[5])).toBeLessThanOrEqual(1);
  // Even the strongest mix never turns a brighter part darker than a darker one.
  for (const extreme of [
    { highlight: 4, shadow: 5, range: 1 },
    { highlight: -3, shadow: -3, range: 1 },
  ]) {
    const { ramp } = await tone(extreme);
    expect([...ramp].sort((a, b) => a - b)).toEqual(ramp);
  }
});

test("dynamic range brings back highlights that extra exposure would lose", async ({ page }) => {
  await openRenderer(page);
  const rows = [1.2, 0, 0, 0, 0, 1.2, 0, 0, 0, 0, 1.2, 0];
  const lost = await measure(page, { rows });
  const kept = await measure(page, { rows, tone: { highlight: 0, shadow: 0, range: 1 } });
  expect(lost.ramp[10] - lost.ramp[9]).toBe(0);
  expect(kept.ramp[10] - kept.ramp[9]).toBeGreaterThan(3);
});

test("sharpness, noise reduction and color chrome", async ({ page }) => {
  await openRenderer(page);
  const plain = await measure(page, {});
  expect((await measure(page, { sharpness: 4 })).edge).toBeGreaterThan(plain.edge + 5);
  expect((await measure(page, { sharpness: -4 })).edge).toBeLessThan(plain.edge - 5);
  expect((await measure(page, { noise: 4 })).edge).toBeLessThan(plain.edge);
  expect((await measure(page, { noise: -4 })).edge).toBeGreaterThan(plain.edge);
  const chrome = await measure(page, { chrome: 1 });
  for (const [i, value] of chrome.red.entries()) {
    expect(plain.red[i] - value).toBeGreaterThanOrEqual(8); // deeper color, the same hue
    expect(plain.red[i] - value).toBeLessThanOrEqual(12);
  }
  expect(chrome.blue).toEqual(plain.blue); // Fujifilm has a separate setting for blue
  expect(chrome.ramp).toEqual(plain.ramp); // gray stays
});

test("Color Chrome FX Blue deepens only blue", async ({ page }) => {
  await openRenderer(page);
  const plain = await measure(page, {});
  const deep = await measure(page, { chromeBlue: 1 });
  expect(deep.blue[2]).toBeLessThan(plain.blue[2] - 30);
  expect(deep.red).toEqual(plain.red);
  expect(deep.ramp).toEqual(plain.ramp);
});

test("clarity changes contrast near an edge and leaves flat areas alone", async ({ page }) => {
  await openRenderer(page);
  const plain = await measure(page, {});
  const clear = await measure(page, { clarity: 5 });
  const soft = await measure(page, { clarity: -5 });
  expect(clear.edge).toBeGreaterThan(plain.edge + 4);
  expect(soft.edge).toBeLessThan(plain.edge - 4);
  for (const { left, right } of [clear, soft])
    for (const [i, value] of [...left, ...right].entries())
      expect(Math.abs(value - [...plain.left, ...plain.right][i])).toBeLessThanOrEqual(1);
});

test("glare puts orange light on the right and leaves the left alone", async ({ page }) => {
  await openRenderer(page);
  const plain = await measure(page, {});
  const glare = await measure(page, { glare: 1 });
  const [red, green, blue] = glare.right;
  expect(red).toBeGreaterThan(green + 20);
  expect(green).toBeGreaterThan(blue + 40);
  expect(green).toBeGreaterThan(plain.right[1]); // light is added, not painted over the photo
  expect(glare.left).toEqual(plain.left);
});

/** Draws grain on flat gray, and compares every pixel with its neighbors. */
function measureGrain(page: Page, width: number, height: number, fineGrain = false) {
  return page.evaluate(
    async ({ width, height, fineGrain }) => {
      const load = (name: string) => import(`/__render/${name}`);
      const { createRenderer } = await load("features/filters/lib/render");
      const source = new OffscreenCanvas(width, height);
      const context = source.getContext("2d")!;
      context.fillStyle = "rgb(128, 128, 128)";
      context.fillRect(0, 0, width, height);
      const canvas = document.createElement("canvas");
      const renderer = createRenderer(canvas);
      const rows = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
      renderer.draw(source.transferToImageBitmap(), { rows, vignette: 0, grain: 0.2, fineGrain });
      const out = new OffscreenCanvas(width, height).getContext("2d")!;
      out.drawImage(canvas, 0, 0);
      renderer.destroy();
      const { data } = out.getImageData(0, 0, width, height);
      const at = (x: number, y: number) => data[(y * width + x) * 4] - 128;
      const size = 700;
      const alike = (right: number, down: number) => {
        let sum = 0;
        for (let y = 0; y < size; y++)
          for (let x = 9; x < size; x++) sum += at(x, y) * at(x + right, y + down);
        return sum / (size * (size - 9));
      };
      const strength = alike(0, 0);
      const pattern = [];
      for (let down = 0; down <= 9; down++)
        for (let right = -9; right <= 9; right++)
          if (Math.hypot(right, down) >= 6) pattern.push(Math.abs(alike(right, down)) / strength);
      const steps = Array.from({ length: 12 }, (_, x) => {
        let sum = 0;
        for (let y = 0; y < size; y++) sum += Math.abs(at(x + 1, y) - at(x, y));
        return sum / size;
      });
      return {
        strength: Math.sqrt(strength),
        neighbors: alike(1, 0) / strength,
        pattern: Math.max(...pattern),
        evenness: Math.min(...steps) / Math.max(...steps),
      };
    },
    { width, height, fineGrain },
  );
}

test("grain is random and even at every photo size", async ({ page }) => {
  await openRenderer(page);
  for (const [width, height] of [
    [1080, 720],
    [1620, 1080],
    [2400, 1600],
  ]) {
    const grain = await measureGrain(page, width, height);
    expect(grain.strength, `${width}`).toBeGreaterThan(12);
    expect(grain.strength, `${width}`).toBeLessThan(17);
    expect(grain.pattern, `${width}`).toBeLessThan(0.02);
    expect(grain.evenness, `${width}`).toBeGreaterThan(0.6);
  }
});

test("small grain is finer than large grain, and as random", async ({ page }) => {
  await openRenderer(page);
  const large = await measureGrain(page, 3600, 2400);
  const small = await measureGrain(page, 3600, 2400, true);
  expect(small.neighbors).toBeLessThan(large.neighbors - 0.3);
  expect(small.strength).toBeGreaterThan(large.strength * 1.5);
  expect(small.pattern).toBeLessThan(0.02);
});

test("a full-size photo stays large enough to print", async ({ page }) => {
  await openRenderer(page);
  const [result] = await render(page, { width: 6240, height: 4160, filters: ["warm"] });
  expect(result.width).toBeGreaterThanOrEqual(3600);
  expect(result.height).toBeGreaterThanOrEqual(2400);
});

test("a 25 MB photo is accepted, and the original stays unchanged", async ({ request }) => {
  const id = randomUUID();
  const origin = { origin: mine().web };
  expect((await request.post("/api/capture", { data: { id }, headers: origin })).status()).toBe(
    200,
  );
  const original = await (await request.get(`/api/photos/${id}/original`)).body();
  // A JPEG decoder ignores what follows the end marker, so padding makes a valid 25 MB file.
  const large = Buffer.concat([original, Buffer.alloc(25_000_000 - original.length, 7)]);
  const saved = await request.put(`/api/photos/${id}/filtered?filter=mono`, {
    data: large,
    headers: origin,
  });
  expect(saved.status()).toBe(200);
  expect((await filteredPhoto(request, id)).length).toBeGreaterThan(10_000);
  const sha = (data: Buffer) => createHash("sha256").update(data).digest("hex");
  expect(sha(original)).toBe(sha(readFileSync(`${mine().data}/photos/${id}/original.jpg`)));
});
