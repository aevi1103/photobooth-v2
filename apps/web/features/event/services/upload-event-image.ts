type Result = { id: string } | { error: string } | "signed-out";

export async function uploadEventImage(file: File): Promise<Result> {
  const response = await fetch("/api/staff/event-image", { method: "POST", body: file }).catch(
    () => null,
  );
  const body = await response?.json().catch(() => null);
  if (response?.status === 401) return "signed-out";
  if (!response?.ok) return { error: body?.message ?? "The image was not added. Try again." };
  return { id: body.id };
}
