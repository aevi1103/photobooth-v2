/** Quick choices next to the color picker, from the official shadcn/ui themes and a palette that staff chose. */
export const QUICK_COLORS = {
  Red: "#c10007",
  Rose: "#c70036",
  Pink: "#c6005c",
  Violet: "#7008e7",
  Blue: "#1447e6",
  Teal: "#00786f",
  Emerald: "#007a55",
  Amber: "#bb4d00",
  Midnight: "#100007",
  Plum: "#200116",
  Oxblood: "#2d0605",
  Burgundy: "#4c0827",
  Mint: "#80d39b",
};

/** A typed color as #rrggbb, or null. */
export const parseColor = (typed: string) => {
  const digits = /^#?([0-9a-f]{6})$/i.exec(typed.trim())?.[1];
  return digits ? `#${digits.toLowerCase()}` : null;
};

/** Black or white, whichever reads better on this color (WCAG contrast). */
export function textOn(color: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(color.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? "#000000" : "#ffffff";
}
