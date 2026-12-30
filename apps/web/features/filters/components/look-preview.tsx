"use client";

import { useResource } from "@/hooks/use-resource";
import { loadPhotoPicture } from "../lib/photo-picture";
import type { Look } from "../types/look";
import { LookCanvas } from "./look-canvas";

const PREVIEW_WIDTH = 1600;

function NewestPhoto({ photoId, look }: { photoId: string; look: Look }) {
  const { value: picture } = useResource(
    () =>
      loadPhotoPicture(`/api/photos/${photoId}/original`, {
        resizeWidth: PREVIEW_WIDTH,
        resizeQuality: "high",
      }),
    (loaded) => loaded.destroy(),
  );
  if (!picture) return null;
  return <LookCanvas picture={picture} look={look} label="Newest photo with these settings" />;
}

export function LookPreview({ photoId, look }: { photoId: string | undefined; look: Look }) {
  return (
    <div className="relative grid aspect-3/2 w-full place-items-center rounded-md bg-card">
      {photoId ? (
        <NewestPhoto key={photoId} photoId={photoId} look={look} />
      ) : (
        <p className="text-lg text-muted-foreground">Take a test shot to see a preview.</p>
      )}
    </div>
  );
}
