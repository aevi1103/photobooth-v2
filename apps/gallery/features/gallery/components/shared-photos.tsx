import { PhotoGallery } from "@photobooth/photos/photo-gallery";
import type { GalleryPhoto } from "@photobooth/photos/types";
import type { Link } from "../types/link";
import { Message } from "./message";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" });

export function SharedPhotos({ link, photos }: { link: Link; photos: GalleryPhoto[] }) {
  const title = link.event?.name ?? "Your photos";
  if (!photos.length) {
    return (
      <Message title={title}>
        The photos are still being uploaded. Reload this page in a few minutes.
      </Message>
    );
  }
  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-8">
      <header className="mb-6">
        <h1 className="font-heading text-4xl font-bold text-balance">{title}</h1>
        <p className="mt-2 text-lg text-muted-foreground">
          Press and hold a photo, or right-click it, to download, share or print it. Available until{" "}
          {formatDate(link.expires_at)}.
        </p>
      </header>
      <PhotoGallery photos={photos} />
    </main>
  );
}
