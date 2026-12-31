import { ErrorAlert } from "@/components/error-alert";
import type { GalleryData } from "../services/gallery-api";
import { useGalleryStore } from "../stores/gallery-store";
import { EventBar } from "./event-bar";
import { GalleryDialog } from "./gallery-dialog";
import { GalleryPhotos } from "./gallery-photos";
import { SelectionBar } from "./selection-bar";

export function GalleryContent({ data }: { data: GalleryData }) {
  const error = useGalleryStore((state) => state.error);
  const choice = useGalleryStore((state) => state.choice);
  const dialog = useGalleryStore((state) => state.dialog);
  return (
    <>
      <EventBar data={data} />
      {error && !dialog && <ErrorAlert>{error}</ErrorAlert>}
      <SelectionBar canUpload={data.sharing.configured} />
      <GalleryPhotos key={choice} sharing={data.sharing} />
      {dialog && <GalleryDialog name={dialog} data={data} />}
    </>
  );
}
