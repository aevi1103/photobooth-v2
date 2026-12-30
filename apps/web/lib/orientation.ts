export type Orientation = "landscape" | "portrait" | "portrait-left" | "portrait-right";

export const isUpright = (orientation: Orientation) => orientation !== "landscape";
