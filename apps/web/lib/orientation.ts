export type Orientation = "landscape" | "portrait" | "portrait-left" | "portrait-right";

export const isUpright = (orientation: Orientation) => orientation !== "landscape";

export const isLandscape = ({ width, height }: { width: number; height: number }) => width > height;

export function cameraFor(landscape: boolean, current: Orientation): Orientation {
  if (landscape) return "landscape";
  return isUpright(current) ? current : "portrait";
}
