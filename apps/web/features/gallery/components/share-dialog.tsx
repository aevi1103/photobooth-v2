import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { ToggleChoice } from "@/components/toggle-choice";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { LinkCode } from "./link-code";

type Props = {
  title: string;
  replacesLink: boolean;
  working: boolean;
  error: string;
  onShare: (days: number) => Promise<string | null>;
  onClose: () => void;
};

const DAYS = { 1: "1 day", 7: "7 days", 30: "30 days" };

const explain = (url: string | null, replacesLink: boolean) => {
  if (url) {
    return "Send this link now: it is not shown again. The first device that opens it keeps it. Photos appear as they are uploaded.";
  }
  const what = "Uploads this event's photos and collages, and every new one. Test shots stay here.";
  return replacesLink ? `${what} The link you shared before stops working.` : what;
};

export function ShareDialog({ title, replacesLink, working, error, onShare, onClose }: Props) {
  const [days, setDays] = useState("7");
  const [url, setUrl] = useState<string | null>(null);
  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !working && onClose()}>
      <DialogContent showCloseButton={false} className="gap-5 select-none sm:max-w-2xl">
        <DialogTitle className="text-2xl">Share {title}</DialogTitle>
        <DialogDescription className="text-lg">{explain(url, replacesLink)}</DialogDescription>
        {url ? (
          <LinkCode url={url} />
        ) : (
          <ToggleChoice
            name="The link works for"
            value={days}
            options={DAYS}
            className="grid-cols-3"
            onChange={(next) => setDays(String(next))}
          />
        )}
        {error && <ErrorAlert>{error}</ErrorAlert>}
        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            className="h-16 px-10 text-xl"
            disabled={working}
            onClick={onClose}
          >
            {url ? "Done" : "Cancel"}
          </Button>
          {!url && (
            <Button
              className="h-16 px-10 text-xl"
              disabled={working}
              onClick={async () => setUrl(await onShare(Number(days)))}
            >
              {working ? "Making the link…" : "Make link"}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
