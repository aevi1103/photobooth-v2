"use client";

import { Download, Printer, Share2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "./context-menu";
import { PrintFrame } from "./print-frame";
import { canSharePhotos, fileName, sharePhoto } from "./share-photo";
import type { GalleryPhoto } from "./types";

type Props = {
  photos: GalleryPhoto[];
  /** More items at the end of the menu. */
  extraItems?: (photo: GalleryPhoto) => ReactNode;
  children: ReactNode;
};

const ITEM = "h-14 px-4 text-lg [&_svg]:size-5!";

/** One menu for the whole gallery. Each photo is an element with its id in data-id. */
export function PhotoMenu({ photos, extraItems, children }: Props) {
  const [photo, setPhoto] = useState<GalleryPhoto | null>(null);
  const [printing, setPrinting] = useState<{ photo: GalleryPhoto; count: number } | null>(null);

  const photoAt = (target: EventTarget | null) => {
    const id = target instanceof Element && target.closest("[data-id]")?.getAttribute("data-id");
    return photos.find((other) => other.id === id) ?? null;
  };

  return (
    <>
      <ContextMenu
        onOpenChange={(open, details) => {
          if (!open) return;
          const pressed = photoAt(details.event.target);
          if (pressed) setPhoto(pressed);
          else details.cancel();
        }}
      >
        <ContextMenuTrigger>{children}</ContextMenuTrigger>
        {photo && (
          <ContextMenuContent className="min-w-56">
            <ContextMenuItem
              className={ITEM}
              render={<a href={photo.download ?? photo.full} download={fileName(photo)} />}
            >
              <Download aria-hidden />
              Download
            </ContextMenuItem>
            {canSharePhotos() && (
              <ContextMenuItem className={ITEM} onClick={() => sharePhoto(photo)}>
                <Share2 aria-hidden />
                Share
              </ContextMenuItem>
            )}
            <ContextMenuItem
              className={ITEM}
              onClick={() => setPrinting({ photo, count: (printing?.count ?? 0) + 1 })}
            >
              <Printer aria-hidden />
              Print
            </ContextMenuItem>
            {extraItems?.(photo)}
          </ContextMenuContent>
        )}
      </ContextMenu>
      {printing && <PrintFrame key={printing.count} photo={printing.photo} />}
    </>
  );
}
