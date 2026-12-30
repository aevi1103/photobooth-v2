"use client";

import { type ReactNode, useState } from "react";
import Masonry from "./masonry";
import { PhotoDialog } from "./photo-dialog";
import { PhotoMenu } from "./photo-menu";
import type { GalleryPhoto } from "./types";

type Props = {
  photos: GalleryPhoto[];
  /** What to put on top of a photo. */
  overlay?: (id: string) => ReactNode;
  extraItems?: (photo: GalleryPhoto) => ReactNode;
};

export function PhotoGallery({ photos, overlay, extraItems }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = photos.find((photo) => photo.id === openId);
  const items = photos.map(({ id, thumbnail, label, width, height }) => ({
    id,
    img: thumbnail,
    alt: label,
    width,
    height,
  }));

  return (
    <>
      <PhotoMenu photos={photos} extraItems={extraItems}>
        <Masonry
          items={items}
          columnWidth={260}
          columns={photos.length === 1 ? 1 : "auto"}
          className={photos.length === 1 ? "max-w-md" : ""}
          blurToFocus={false}
          stagger={0.02}
          draggable={false}
          overlay={overlay && ((item) => overlay(String(item.id)))}
          onItemClick={(item) => setOpenId(String(item.id))}
        />
      </PhotoMenu>
      {opened && <PhotoDialog photo={opened} onClose={() => setOpenId(null)} />}
    </>
  );
}
