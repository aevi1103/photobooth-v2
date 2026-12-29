"use client";

import { cn } from "cn";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";

/** A page with only the collage. It prints itself once the picture is there. */
const printPage = (src: string) => `<!doctype html><title>Collage</title>
<style>@page{size:4in 6in;margin:0}html,body{margin:0;height:100%}img{display:block;width:100%;height:100%;object-fit:contain}</style>
<img src="${src}" onload="print()">`;

export function CollageDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const src = `/api/photos/${id}/original`;
  const [prints, setPrints] = useState(0); // each press makes a new page, so it prints again
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-auto grid-cols-[auto_16rem] select-none sm:max-w-none"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="Collage" className="aspect-2/3 h-[80dvh] max-w-none" />
        <div className="flex flex-col gap-3">
          <DialogTitle className="mb-auto text-2xl">Collage</DialogTitle>
          <Button className="h-16 text-xl" onClick={() => setPrints(prints + 1)}>
            <Printer aria-hidden />
            Print
          </Button>
          <a
            href={src}
            download={`collage-${id}.jpg`}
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
            srcDoc={printPage(src)}
            className="fixed size-0"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
