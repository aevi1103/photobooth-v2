"use client";

import type { Look } from "@/features/filters/types/look";
import { useMountEffect } from "@/hooks/use-mount-effect";
import type { GuestPicture } from "../lib/guest-picture";
import { savePicture, saveShots } from "../services/save-picture";

type Props = {
  picture: GuestPicture | null;
  look: Look;
  filter: string;
  shots: string[];
  onSaved: (id: string | null) => void;
};

export function SavePicture({ picture, look, filter, shots, onSaved }: Props) {
  useMountEffect(() => {
    let left = false;
    const saving = picture ? savePicture(picture, look, filter) : Promise.resolve();
    saving.then(() => {
      if (left) return;
      onSaved(picture?.id ?? null);
      if (picture) saveShots(shots, look, filter);
    });
    return () => {
      left = true;
    };
  });
  return null;
}
