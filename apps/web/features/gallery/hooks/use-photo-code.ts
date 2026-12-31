import { useState } from "react";
import { isRefused } from "@/lib/staff-request";
import { markSignedOut } from "@/stores/session-store";
import { sharePhotoLink } from "../services/gallery-api";

export type PhotoCode = { id: string; url: string | null; error: string };

export function usePhotoCode() {
  const [code, setCode] = useState<PhotoCode | null>(null);

  async function show(id: string) {
    setCode({ id, url: null, error: "" });
    const answer = await sharePhotoLink(id);
    if (answer === "signed-out") return markSignedOut();
    const result = isRefused(answer) ? { error: answer.refusal } : { url: answer.url };
    setCode((current) => (current?.id === id ? { ...current, ...result } : current));
  }

  return { code, show, close: () => setCode(null) };
}
