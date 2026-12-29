import { callCamera } from "@/lib/camera-client";
import { guarded } from "@/lib/guard";

export const GET = guarded((request) => callCamera("/preview", { signal: request.signal }));
