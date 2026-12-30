import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import type { Gallery } from "../hooks/use-gallery";
import { useSelection } from "../hooks/use-selection";
import { ALL, currentEvent, photosOf } from "../lib/event-choice";
import { type GalleryData, removeFromCloud, stopSharing } from "../services/gallery-api";
import { EventBar } from "./event-bar";
import { GalleryDialog, type GalleryDialogName } from "./gallery-dialog";
import { GalleryPhotos } from "./gallery-photos";
import { SelectionBar } from "./selection-bar";

type Props = { gallery: Gallery; data: GalleryData; onSignedOut: () => void };

export function GalleryContent({ gallery, data, onSignedOut }: Props) {
  const { error, working, change, clearError } = gallery;
  const [choice, setChoice] = useState(() => currentEvent(data.events)?.id ?? ALL);
  const [dialog, setDialog] = useState<GalleryDialogName | null>(null);
  const photos = photosOf(data.photos, choice);
  const selection = useSelection(photos);
  const open = (name: GalleryDialogName) => {
    clearError();
    setDialog(name);
  };
  const removeSelected = async () => {
    const ids = selection.photos.map((photo) => photo.id);
    if (await change(() => removeFromCloud(ids))) selection.clear();
  };

  return (
    <>
      <EventBar
        data={data}
        choice={choice}
        working={working}
        onChoose={(next) => {
          setChoice(next);
          selection.clear();
        }}
        onShare={() => open("share")}
        onTurnOff={() => change(() => stopSharing(choice))}
      />
      {error && !dialog && <ErrorAlert>{error}</ErrorAlert>}
      <SelectionBar
        selection={selection}
        total={photos.length}
        working={working}
        canUpload={data.sharing.configured}
        onUpload={() => open("upload")}
        onMove={() => open("move")}
        onRemove={removeSelected}
      />
      <GalleryPhotos
        key={choice}
        photos={photos}
        sharing={data.sharing}
        selection={selection}
        onSignedOut={onSignedOut}
      />
      {dialog && (
        <GalleryDialog
          name={dialog}
          gallery={gallery}
          data={data}
          choice={choice}
          selection={selection}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
