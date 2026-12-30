import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { PhotoCode } from "../hooks/use-photo-code";
import { LinkCode } from "./link-code";

export function PhotoCodeDialog({ code, onClose }: { code: PhotoCode; onClose: () => void }) {
  const { url, error } = code;
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="gap-5 select-none sm:max-w-2xl">
        <DialogTitle className="text-2xl">Scan to get the photo</DialogTitle>
        <DialogDescription className="text-lg">
          Works on any phone for 7 days. It shows only this photo.
        </DialogDescription>
        {url && <LinkCode url={url} />}
        {error && <ErrorAlert>{error}</ErrorAlert>}
        {!url && !error && <Spinner className="mx-auto size-12" />}
        <Button variant="outline" className="h-16 text-xl" onClick={onClose}>
          Close
        </Button>
      </DialogContent>
    </Dialog>
  );
}
