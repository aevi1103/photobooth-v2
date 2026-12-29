import type { CustomFilter } from "./look";

export type SliderKey = {
  [K in keyof CustomFilter]: CustomFilter[K] extends number
    ? number extends CustomFilter[K]
      ? K
      : never
    : never;
}[keyof CustomFilter];

/** `scale` turns the number on the screen into the stored one. */
export type SliderSetting = {
  key: SliderKey;
  name: string;
  min: number;
  max: number;
  step: number;
  whole?: boolean;
  scale?: number;
};
