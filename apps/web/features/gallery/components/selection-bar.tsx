import { CloudOff, CloudUpload, FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useShownPhotos } from "../hooks/use-shown-photos";
import { removeFromCloud } from "../services/gallery-api";
import { useGalleryStore } from "../stores/gallery-store";
import type { Photo } from "../types/photo";

const BUTTON = "h-14 px-5 text-lg";

const idsOf = (photos: Photo[]) => photos.map((photo) => photo.id);

export function SelectionBar({ canUpload }: { canUpload: boolean }) {
  const { photos, selected } = useShownPhotos();
  const working = useGalleryStore((state) => state.working);
  const change = useGalleryStore((state) => state.change);
  const select = useGalleryStore((state) => state.select);
  const openDialog = useGalleryStore((state) => state.openDialog);
  const total = photos.length;
  const { length } = selected;
  const disabled = working || !length;
  const removeSelected = async () => {
    if (await change(() => removeFromCloud(idsOf(selected)))) select([]);
  };
  return (
    <div className="flex items-center gap-3">
      <p role="status" className="min-w-32 text-lg">
        {length ? `${length} selected` : `${total} ${total === 1 ? "photo" : "photos"}`}
      </p>
      <Button
        variant="ghost"
        className={BUTTON}
        disabled={!total}
        onClick={() => select(idsOf(photos))}
      >
        Select all
      </Button>
      <Button variant="ghost" className={BUTTON} disabled={!length} onClick={() => select([])}>
        Clear
      </Button>
      <Button
        className={`ml-auto ${BUTTON}`}
        disabled={disabled || !canUpload}
        onClick={() => openDialog("upload")}
      >
        <CloudUpload aria-hidden />
        Upload
      </Button>
      <Button
        variant="secondary"
        className={BUTTON}
        disabled={disabled}
        onClick={() => openDialog("move")}
      >
        <FolderInput aria-hidden />
        Move to event
      </Button>
      <Button
        variant="outline"
        className={BUTTON}
        disabled={disabled || !canUpload}
        onClick={removeSelected}
      >
        <CloudOff aria-hidden />
        Remove from cloud
      </Button>
    </div>
  );
}
