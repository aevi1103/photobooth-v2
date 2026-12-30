import { useState } from "react";
import type { Photo } from "@/features/gallery/types/photo";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { repeat } from "@/lib/repeat";
import { type Command, loadBooth, SIGNED_OUT, sendCommand } from "../services/staff-api";
import type { Status } from "../types/staff";

const POLL_MS = 3_000;

export function useBoothStatus(onSignedOut: () => void) {
  const [status, setStatus] = useState<Status | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [unreachable, setUnreachable] = useState(false);
  const [working, setWorking] = useState(false);

  async function refresh() {
    const booth = await loadBooth();
    if (booth === SIGNED_OUT) return onSignedOut();
    setUnreachable(!booth);
    if (!booth) return;
    setStatus(booth.status);
    setPhotos(booth.photos);
  }

  async function command(name: Command) {
    setWorking(true);
    await sendCommand(name);
    await refresh();
    setWorking(false);
  }

  useMountEffect(() => repeat(refresh, POLL_MS));

  return { status, photos, unreachable, working, refresh, command };
}

export type BoothState = ReturnType<typeof useBoothStatus>;
