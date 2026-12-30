import { cn } from "cn";
import { ArrowLeft, Cloud, CloudOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sharingStatus } from "../lib/sharing-status";
import type { Sharing } from "../types/sharing";

type Props = { sharing: Sharing | undefined; eventTitle: string | undefined; onLeave: () => void };

export function GalleryHeader({ sharing, eventTitle, onLeave }: Props) {
  const Icon = sharing?.online ? Cloud : CloudOff;
  return (
    <header className="flex items-center gap-6">
      <h1 className="font-heading text-4xl font-bold">Gallery</h1>
      {sharing && (
        <p
          role="status"
          className={cn(
            "flex items-center gap-2 text-lg",
            !sharing.online && "text-muted-foreground",
          )}
        >
          <Icon aria-hidden className="size-6 shrink-0" />
          {sharingStatus(sharing)}
        </p>
      )}
      <p className="ml-auto truncate text-lg text-muted-foreground">
        New photos go to: <span className="text-foreground">{eventTitle ?? "No event"}</span>
      </p>
      <Button variant="outline" size="touch" className="h-16 text-xl" onClick={onLeave}>
        <ArrowLeft aria-hidden />
        Back
      </Button>
    </header>
  );
}
