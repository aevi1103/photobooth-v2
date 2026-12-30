import { buttonVariants } from "@photobooth/photos/button";
import type { GalleryPhoto } from "@photobooth/photos/types";
import { cn } from "cn";
import { Download } from "lucide-react";
import { timeLeft } from "../lib/time-left";
import { Message } from "./message";

type Props = { photo: GalleryPhoto | undefined; expiresAt: string };

export function PhotoPage({ photo, expiresAt }: Props) {
  if (!photo) {
    return (
      <Message title="Your photo is on its way">
        <meta httpEquiv="refresh" content="5" />
        It is still being uploaded. This page shows it as soon as it is here.
      </Message>
    );
  }
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col items-center justify-center gap-5 p-4 text-center sm:p-8">
      <h1 className="font-heading text-4xl font-bold">Your photo</h1>
      <img
        src={photo.full}
        alt={photo.name}
        width={photo.width}
        height={photo.height}
        className="h-auto max-h-[70dvh] w-auto max-w-full rounded-lg"
      />
      <a
        href={photo.download}
        download
        className={cn(buttonVariants(), "h-16 w-full max-w-sm text-xl")}
      >
        <Download aria-hidden />
        Download
      </a>
      <p className="text-lg text-balance text-muted-foreground">
        Save it now: this page works for {timeLeft(expiresAt)} more.
      </p>
    </main>
  );
}
