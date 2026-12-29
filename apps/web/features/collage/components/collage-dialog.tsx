"use client";

import { cn } from "cn";
import { Download, Printer } from "lucide-react";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { printPage } from "../lib/print-page";

export function CollageDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const src = `/api/photos/${id}/original`;
  const [prints, setPrints] = useState(0);
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="w-auto grid-cols-[auto_16rem] select-none sm:max-w-none"
      >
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
