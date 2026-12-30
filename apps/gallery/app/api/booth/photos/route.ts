import { forBooth } from "@/features/gallery/lib/for-booth";
import { deletePhotos, photosAfter, savePhoto } from "@/features/gallery/services/online-copy";

export const GET = forBooth(({ url }) => photosAfter(new URL(url).searchParams.get("after")));

export const PUT = forBooth(async (request) => savePhoto(await request.json()));

export const DELETE = forBooth(({ url }) => deletePhotos(new URL(url).searchParams.getAll("id")));
