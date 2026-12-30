import { forBooth } from "@/features/gallery/lib/for-booth";
import { saveEvent } from "@/features/gallery/services/online-copy";

export const PUT = forBooth(async (request) => saveEvent(await request.json()));
