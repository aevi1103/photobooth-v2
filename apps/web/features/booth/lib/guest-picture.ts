import { PAPER } from "@/features/collage/constants/collage";
import {
  activeFrame,
  drawCollage,
  isCollage,
  loadBackground,
  loadFonts,
  printOf,
} from "@/features/collage/lib/collage";
import { drawFramed, loadFrame, photoWidth } from "@/features/collage/lib/frame";
import { collageLayout } from "@/features/collage/lib/layout";
import { collageFonts, collageTexts } from "@/features/collage/lib/texts";
import {
  type LookPicture,
  loadPhotoPicture,
  onlyNewLooks,
} from "@/features/filters/lib/photo-picture";
import { createRenderer, toJpeg } from "@/features/filters/lib/render";
import { loadPhoto } from "@/lib/load-photo";
import type { GuestSettings } from "../types/guest-settings";

/** What the guest sees and gets: one photo, or several on one print. `path` is where it is saved. */
export type GuestPicture = LookPicture & { id: string; path: string };
/** `preview` is quick to filter again and again. */
type ReviewPicture = GuestPicture & { preview: LookPicture };

const PREVIEW_WIDTH = 1600;
const originalPath = (id: string) => `/api/photos/${id}/original`;

async function loadCollage(
  ids: string[],
  { collage: saved, event, theme, orientation }: GuestSettings,
): Promise<LookPicture> {
  const collage = printOf(saved);
  const chosen = activeFrame(collage);
  const frame = chosen && (await loadFrame(chosen));
  const texts = collageTexts(collage, event.title, theme.heading_font);
  const layout = collageLayout(collage, texts, orientation);
  const resizeWidth = photoWidth(frame ?? { boxes: layout.photos }, orientation);
  const images: ImageBitmap[] = [];
  // One at a time: a full-size photo takes 100 MB while it is opened.
  for (const id of ids) {
    images.push(
      await loadPhoto(originalPath(id), {
        resizeWidth,
        resizeQuality: "high",
      }),
    );
  }
  const written = [...texts.above, ...texts.below].map(({ text }) => text).join("");
  const [fonts, background] = await Promise.all([
    loadFonts(written, collageFonts(collage, theme.heading_font)),
    loadBackground(collage.background),
  ]);
  const filtered = document.createElement("canvas");
  const renderer = createRenderer(filtered);
  const canvas = Object.assign(document.createElement("canvas"), frame?.paper ?? PAPER);
  canvas.className = "size-full object-contain";
  const context = canvas.getContext("2d")!;
  return {
    canvas,
    draw: onlyNewLooks((look) => {
      const photo = (index: number) => {
        renderer.draw(images[index], look);
        return filtered;
      };
      if (frame) drawFramed(context, photo, frame, ids.length);
      else drawCollage(context, photo, collage, texts, fonts, background, orientation);
    }),
    toJpeg: () => toJpeg(canvas),
    destroy() {
      for (const image of images) image.close();
      background?.close();
      frame?.image.close();
      renderer.destroy();
    },
  };
}

export const loadShot = async (id: string): Promise<GuestPicture> => ({
  ...(await loadPhotoPicture(originalPath(id))),
  id,
  path: `/api/photos/${id}/filtered`,
});

async function loadReviewShot(id: string): Promise<ReviewPicture> {
  const shot = await loadShot(id);
  try {
    // After the first one: a full-size photo takes 100 MB while it is opened.
    const preview = await loadPhotoPicture(originalPath(id), {
      resizeWidth: PREVIEW_WIDTH,
      resizeQuality: "high",
    });
    return {
      ...shot,
      preview,
      destroy() {
        shot.destroy();
        preview.destroy();
      },
    };
  } catch (error) {
    shot.destroy();
    throw error;
  }
}

export async function loadGuestPicture(
  ids: string[],
  settings: GuestSettings,
): Promise<ReviewPicture> {
  if (isCollage(ids, settings.collage)) {
    const id = crypto.randomUUID();
    const collage = await loadCollage(ids, settings);
    return { ...collage, id, path: `/api/collages/${id}`, preview: collage };
  }
  return loadReviewShot(ids[0]);
}
