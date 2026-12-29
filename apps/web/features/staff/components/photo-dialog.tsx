"use client";

import { cn } from "cn";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { photoPath } from "../lib/photo-path";
import { printPage } from "../lib/print-page";
import type { Photo } from "../types/staff";

export function PhotoDialog({ photo, onClose }: { photo: Photo; onClose: () => void }) {
  const [prints, setPrints] = useState(0);
  const src = photoPath(photo);
  const name = photo.kind === "collage" ? "Collage" : "Photo";
  const shape = photo.width / photo.height;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-auto grid-cols-[auto_16rem] select-none sm:max-w-none"
      >
        <img
          src={src}
          alt={name}
          className="max-w-none"
          style={{ aspectRatio: shape, width: `min(100dvw - 24rem, 80dvh * ${shape})` }}
        />
        <div className="flex flex-col gap-3">
          <DialogTitle className="mb-auto text-2xl">{name}</DialogTitle>
          <Button className="h-16 text-xl" onClick={() => setPrints(prints + 1)}>
            <Printer aria-hidden />
            Print
          </Button>
          <a
            href={src}
            download={`${name.toLowerCase()}-${photo.id}.jpg`}
            className={cn(buttonVariants({ variant: "secondary" }), "h-16 text-xl")}
          >
            <Download aria-hidden />
            Download
          </a>
          <Button variant="outline" className="h-16 text-xl" onClick={onClose}>
            Close
          </Button>
        </div>
        {prints > 0 && (
          <iframe
            key={prints}
            title="Print"
            aria-hidden
            tabIndex={-1}
            srcDoc={printPage(src, shape > 1)}
            className="fixed size-0"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
