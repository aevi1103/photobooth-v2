import { badRequest, isPhotoId } from "@/lib/camera-client";
import { staffOnly } from "./staff-only";

type Params = { params: Promise<{ id: string }> };

export const byId = (handle: (id: string, request: Request) => Promise<Response>) =>
  staffOnly(async (request, { params }: Params) => {
    const { id } = await params;
    return isPhotoId(id) ? handle(id, request) : badRequest();
  });
