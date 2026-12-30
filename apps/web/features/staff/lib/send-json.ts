import { callCamera } from "@/lib/camera-client";

export const sendJson = async (path: string, request: Request) =>
  callCamera(path, {
    method: request.method,
    headers: { "content-type": "application/json" },
    body: await request.text(),
  });
