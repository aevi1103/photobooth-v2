"use client";

import type { Look } from "@/features/filters/types/look";
import { useMountEffect } from "@/hooks/use-mount-effect";
import type { GuestPicture } from "../lib/guest-picture";
import { savePicture } from "../services/save-picture";

type Props = { picture: GuestPicture | null; look: Look; filter: string; onSaved: () => void };

export function SavePicture({ picture, look, filter, onSaved }: Props) {
  useMountEffect(() => {
    let left = false;
    const saving = picture ? savePicture(picture, look, filter) : Promise.resolve();
    saving.then(() => {
      if (!left) onSaved();
    });
    return () => {
      left = true;
    };
  });
  return null;
}
