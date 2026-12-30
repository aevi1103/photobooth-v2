import { forBooth } from "@/features/gallery/lib/for-booth";
import { isFileName } from "@/features/gallery/lib/photo-address";
import { uploadAddress } from "@/lib/files";

/** The booth then sends the file to this address with PUT. */
export const POST = forBooth(async (request) => {
  const { name } = await request.json();
  if (!isFileName(name)) return new Response("not a photo's file name", { status: 400 });
  return { url: await uploadAddress(name) };
});
