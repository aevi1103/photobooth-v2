export type UploadResult =
  { id: string; boxes?: number; landscape?: boolean } | { error: string } | "signed-out";

export async function uploadImage(file: File, large = false): Promise<UploadResult> {
  const response = await fetch(`/api/staff/event-image${large ? "?large=true" : ""}`, {
    method: "POST",
    body: file,
  }).catch(() => null);
  const body = await response?.json().catch(() => null);
  if (response?.status === 401) return "signed-out";
  if (!response?.ok) return { error: body?.message ?? "The image was not added. Try again." };
  return { id: body.id };
}
