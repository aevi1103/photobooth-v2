// Color looks applied in the compositor shader, so they show live and are baked into the photo.
// Each step maps rgb to M·rgb + t; rows are [m0, m1, m2, t] for red, green, blue.
export type Affine = number[];

const identity: Affine = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
const luma = [0.2126, 0.7152, 0.0722];

/** Applies `next` after `prev`. */
function then(prev: Affine, next: Affine): Affine {
  const out: Affine = [];
  for (let row = 0; row < 3; row++) {
    const n = next.slice(row * 4, row * 4 + 4);
    for (let col = 0; col < 4; col++) {
      let value = col === 3 ? n[3] : 0;
      for (let k = 0; k < 3; k++) value += n[k] * prev[k * 4 + col];
      out.push(value);
    }
  }
  return out;
}

export const saturation = (s: number): Affine =>
  [0, 1, 2].flatMap((row) => [
    ...luma.map((weight, col) => (1 - s) * weight + (row === col ? s : 0)),
    0,
  ]);
export const contrast = (k: number): Affine =>
  [0, 1, 2].flatMap((row) => [...[0, 1, 2].map((col) => (row === col ? k : 0)), 0.5 * (1 - k)]);
export const tint = (r: number, g: number, b: number): Affine => [
  r,
  0,
  0,
  0,
  0,
  g,
  0,
  0,
  0,
  0,
  b,
  0,
];
export const lift = (r: number, g: number, b: number): Affine => [
  1,
  0,
  0,
  r,
  0,
  1,
  0,
  g,
  0,
  0,
  1,
  b,
];
export const sepia: Affine = [
  0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0,
];

export const chain = (...steps: Affine[]) => steps.reduce(then, identity);
