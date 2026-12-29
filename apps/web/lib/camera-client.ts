import { problem } from "@/lib/guard";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export const isPhotoId = (id: unknown): id is string => typeof id === "string" && UUID.test(id);

export const badRequest = () => problem(400, "invalid", "The request is not valid.");

/** Calls the camera service and passes its answer on, streaming the body. */
export async function callCamera(
  path: string,
  init: RequestInit & { duplex?: "half" } = {},
): Promise<Response> {
  try {
    const answer = await fetch(`${process.env.CAMERA_URL}${path}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(60_000), // a capture may include a reconnect
      ...init,
    });
    // no-store: a guest's photo must not stay in the booth browser's cache.
    const headers = new Headers({ "cache-control": "no-store" });
    for (const name of ["content-type", "content-length"]) {
      const value = answer.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(answer.body, { status: answer.status, headers });
  } catch (error) {
    console.error(`camera service: ${path}:`, error);
    return problem(503, "offline", "The camera service is not answering.");
  }
}

export function postCapture(id: string, kind: "guest" | "staff") {
  return callCamera("/capture", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ id, kind }),
  });
}
