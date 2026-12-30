import type { Look } from "@/features/filters/types/look";
import { type GuestPicture, loadShot } from "../lib/guest-picture";
import { uploadJpeg } from "./booth-api";

/** Never fails: the original is already safe, so the guest is thanked either way. */
export async function savePicture(picture: GuestPicture, look: Look, filter: string) {
  try {
    picture.draw(look);
    await uploadJpeg(`${picture.path}?filter=${filter}`, await picture.toJpeg());
  } catch (error) {
    console.error("save:", error);
  }
}

/** The photos of a collage, one at a time: a full-size photo takes 100 MB while it is opened. */
export async function saveShots(ids: string[], look: Look, filter: string) {
  for (const id of ids) {
    try {
      const shot = await loadShot(id);
      await savePicture(shot, look, filter);
      shot.destroy();
    } catch (error) {
      console.error(`save shot ${id}:`, error);
    }
  }
}
