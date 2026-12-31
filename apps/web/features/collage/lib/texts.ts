import type { Collage, Font, Texts } from "../types/collage";
import { isOnePolaroid } from "./collage";

const LARGEST = { title: 220, subtitle: 160 };

export const collageFonts = ({ title_font, subtitle_font }: Collage, themeFont: Font) => ({
  title: title_font === "theme" ? themeFont : title_font,
  subtitle: subtitle_font,
});

export function collageTexts(collage: Collage, eventTitle: string, themeFont: Font): Texts {
  const fonts = collageFonts(collage, themeFont);
  const title = collage.title.trim() || eventTitle;
  const subtitle = collage.subtitle.trim();
  const written = (text: string, font: Font, largest: number) =>
    text ? [{ text, font, largest, scale: collage.text_size / 100 }] : [];
  if (isOnePolaroid(collage)) {
    return { above: [], below: written(subtitle || title, fonts.subtitle, LARGEST.title) };
  }
  const heading = written(title, fonts.title, LARGEST.title);
  const closing = written(subtitle, fonts.subtitle, LARGEST.subtitle);
  return collage.title_on_top
    ? { above: heading, below: closing }
    : { above: [], below: [...heading, ...closing] };
}
