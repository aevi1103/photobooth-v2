import { useState } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { repeat } from "@/lib/repeat";
import { isRefused, type Refused } from "@/lib/staff-request";
import { type GalleryData, loadGallery } from "../services/gallery-api";

const POLL_MS = 10_000;

export function useGallery(onSignedOut: () => void) {
  const [data, setData] = useState<GalleryData | null>(null);
  const [unreachable, setUnreachable] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState(false);

  async function refresh() {
    const loaded = await loadGallery();
    if (loaded === "signed-out") return onSignedOut();
    if (isRefused(loaded)) return setUnreachable(loaded.refusal);
    setUnreachable("");
    setData(loaded);
  }

  const explain = (refused: Refused) =>
    refused === "signed-out" ? onSignedOut() : setError(refused.refusal);

  async function change<T>(action: () => Promise<T | Refused>) {
    setWorking(true);
    setError("");
    const answer = await action();
    if (isRefused(answer)) explain(answer);
    else await refresh();
    setWorking(false);
    return isRefused(answer) ? null : { answer };
  }

  useMountEffect(() => repeat(refresh, POLL_MS));

  return { data, unreachable, error, working, change, clearError: () => setError("") };
}

export type Gallery = ReturnType<typeof useGallery>;
