import type { Look } from "@/features/filters/types/look";
import type { GuestPicture } from "../lib/guest-picture";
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
