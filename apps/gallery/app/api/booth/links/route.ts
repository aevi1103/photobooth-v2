import { forBooth } from "@/features/gallery/lib/for-booth";
import { addLink, deleteLinks, workingLinks } from "@/features/gallery/services/online-copy";

export const GET = forBooth(workingLinks);

export const POST = forBooth(async (request) => addLink(await request.json()));

export const DELETE = forBooth(({ url }) => deleteLinks(new URL(url).searchParams.getAll("id")));
