import { isUpright, type Orientation } from "./orientation";

const STALE_MS = 5_000;
const CHECK_MS = 1_000;
const RETRY_MS = 1_000;
const LENGTH_BYTES = 4;

export const SHARPEN_ID = "sharpen-live-picture";

type Bytes = Uint8Array<ArrayBuffer>;
type Size = { width: number; height: number };

function join(first: Bytes, second: Bytes): Bytes {
  const both = new Uint8Array(first.length + second.length);
  both.set(first);
  both.set(second, first.length);
  return both;
}

/** The newest whole picture in `received`, so a slow screen skips pictures instead of falling behind. */
export function newestPicture(received: Bytes): { picture: Bytes | null; rest: Bytes } {
  let picture: Bytes | null = null;
  let rest = received;
  while (rest.length >= LENGTH_BYTES) {
    const end = LENGTH_BYTES + new DataView(rest.buffer, rest.byteOffset).getUint32(0);
    if (rest.length < end) break;
    if (end > LENGTH_BYTES) picture = rest.subarray(LENGTH_BYTES, end);
    rest = rest.subarray(end);
  }
  return { picture, rest };
}

const TURNS: Record<Orientation, number> = {
  landscape: 0,
  portrait: 0,
  "portrait-left": -Math.PI / 2,
  "portrait-right": Math.PI / 2,
};

export function frameSize({ width, height }: Size, orientation: Orientation): Size {
  if (!isUpright(orientation)) return { width, height };
  const heightWithoutBars = Math.min(height, Math.round((width * 2) / 3));
  if (orientation === "portrait") {
    return { width: Math.round((heightWithoutBars * 2) / 3), height: heightWithoutBars };
  }
  return { width: heightWithoutBars, height: width };
}

export function drawFrame(
  canvas: HTMLCanvasElement,
  image: CanvasImageSource & Size,
  orientation: Orientation,
) {
  const { width, height } = frameSize(image, orientation);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  const context = canvas.getContext("2d")!;
  context.filter = `url(#${SHARPEN_ID})`;
  context.setTransform(1, 0, 0, 1, width / 2, height / 2);
  context.rotate(TURNS[orientation]);
  context.drawImage(image, -image.width / 2, -image.height / 2);
}

async function draw(canvas: HTMLCanvasElement, picture: Bytes, orientation: Orientation) {
  const image = await createImageBitmap(new Blob([picture]));
  drawFrame(canvas, image, orientation);
  image.close();
}

async function play(
  canvas: HTMLCanvasElement,
  orientation: Orientation,
  signal: AbortSignal,
  onPicture: () => void,
) {
  const response = await fetch("/api/preview", { signal });
  if (!response.ok) throw new Error(`preview: ${response.status}`);
  const reader = response.body!.getReader();
  let received: Bytes = new Uint8Array();
  while (true) {
    const { done, value } = await reader.read();
    if (done) return;
    const { picture, rest } = newestPicture(join(received, value));
    received = rest;
    if (!picture) continue;
    await draw(canvas, picture, orientation);
    onPicture();
  }
}

/** Shows the camera's live picture in `canvas`, and starts again after a break. Returns how to stop. */
export function showLivePicture(
  canvas: HTMLCanvasElement,
  orientation: Orientation,
  onAvailable: (available: boolean) => void,
) {
  let stopped = false;
  let connection = new AbortController();
  let lastPicture = Date.now();

  const watch = setInterval(() => {
    if (Date.now() - lastPicture < STALE_MS) return;
    lastPicture = Date.now();
    onAvailable(false);
    connection.abort();
  }, CHECK_MS);

  async function keepPlaying() {
    while (!stopped) {
      connection = new AbortController();
      await play(canvas, orientation, connection.signal, () => {
        if (stopped) return;
        lastPicture = Date.now();
        onAvailable(true);
      }).catch((error) => {
        if (!stopped) console.warn("preview:", error);
      });
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
  }

  keepPlaying();
  return () => {
    stopped = true;
    clearInterval(watch);
    connection.abort();
  };
}
