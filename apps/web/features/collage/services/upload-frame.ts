import { type UploadResult, uploadImage } from "@/lib/upload-image";
import { MAX_BOXES } from "../constants/collage";
import { prepareFrame } from "../lib/frame";

export async function uploadFrame(file: File): Promise<UploadResult> {
  const frame = await prepareFrame(file).catch(() => null);
  if (!frame) return { error: "Use a JPEG, PNG or WebP image." };
  const { picture, boxes, landscape } = frame;
  if (!boxes) return { error: "No photo boxes found. Make them transparent or plain white." };
  if (boxes > MAX_BOXES)
    return { error: `The frame has ${boxes} photo boxes. Use one with at most ${MAX_BOXES}.` };
  const result = await uploadImage(new File([picture], "frame.png", { type: picture.type }), true);
  return typeof result === "object" && "id" in result ? { ...result, boxes, landscape } : result;
}
