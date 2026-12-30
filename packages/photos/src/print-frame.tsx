import { printPage } from "./print-page";
import type { GalleryPhoto } from "./types";

/** Prints as soon as it is on the page. Give it a new key to print again. */
export function PrintFrame({ photo }: { photo: GalleryPhoto }) {
  return (
    <iframe
      title="Print"
      aria-hidden
      tabIndex={-1}
      srcDoc={printPage(photo.full, photo.width > photo.height)}
      className="fixed size-0"
    />
  );
}
