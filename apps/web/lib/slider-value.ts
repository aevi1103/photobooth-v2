export type Limits = { min: number; max: number; whole?: boolean };

/** Reads a typed value, or says what is wrong with it. */
export function parseValue(
  text: string,
  { min, max, whole }: Limits,
): { value: number } | { error: string } {
  const plain = text.trim().replace("\u2212", "-").replace(",", ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(plain)) return { error: "Use a number" };
  const value = Number(plain);
  if (value < min || value > max) return { error: `Use ${min} to ${max}` };
  if (whole && !Number.isInteger(value)) return { error: "Use a whole number" };
  return { value };
}
