"use client";

import { cn } from "cn";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "./button";
import { Dialog, DialogContent, DialogTitle } from "./dialog";
import { PrintFrame } from "./print-frame";
import { fileName } from "./share-photo";
import type { GalleryPhoto } from "./types";

export function PhotoDialog({ photo, onClose }: { photo: GalleryPhoto; onClose: () => void }) {
  const [prints, setPrints] = useState(0);
  const { name, full, download } = photo;
  const shape = photo.width / photo.height;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-auto select-none sm:max-w-none lg:grid-cols-[auto_16rem]"
      >
        <img
          src={full}
          alt={name}
          className="w-[min(100dvw-5rem,50dvh*var(--shape))] max-w-none justify-self-center lg:w-[min(100dvw-24rem,80dvh*var(--shape))]"
          style={{ aspectRatio: shape, "--shape": shape } as React.CSSProperties}
        />
        <div className="flex flex-col gap-3">
          <DialogTitle className="mb-auto text-2xl">{name}</DialogTitle>
          <Button className="h-16 text-xl" onClick={() => setPrints(prints + 1)}>
            <Printer aria-hidden />
            Print
          </Button>
          <a
            href={download ?? full}
            download={fileName(photo)}
            className={cn(buttonVariants({ variant: "secondary" }), "h-16 text-xl")}
          >
            <Download aria-hidden />
            Download
          </a>
          <Button variant="outline" className="h-16 text-xl" onClick={onClose}>
            Close
          </Button>
        </div>
        {prints > 0 && <PrintFrame key={prints} photo={photo} />}
      </DialogContent>
    </Dialog>
  );
}
