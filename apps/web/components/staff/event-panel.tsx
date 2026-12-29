"use client";

import { ImagePlus, Trash2, TriangleAlert } from "lucide-react";
import { useId, useRef, useState } from "react";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { BoothEvent } from "@/lib/booth-settings";

type Props = {
  event: BoothEvent;
  /** Gets only what changed, because an upload may end after more was typed. */
  onChange: (part: Partial<BoothEvent>) => void;
  onSignedOut: () => void;
};

export function EventPanel({ event, onChange, onSignedOut }: Props) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setUploading(true);
    setError("");
    const response = await fetch("/api/staff/event-image", { method: "POST", body: file }).catch(
      () => null,
    );
    const body = await response?.json().catch(() => null);
    setUploading(false);
    if (response?.status === 401) return onSignedOut();
    if (!response?.ok) return setError(body?.message ?? "The image was not added. Try again.");
    onChange({ image: body.id });
  }

  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-title`} className="text-xl">
            Title
          </Label>
          <Input
            id={`${id}-title`}
            className="h-16 px-5 text-xl md:text-xl"
            maxLength={60}
            autoComplete="off"
            value={event.title}
            onChange={({ target }) => onChange({ title: target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-details`} className="text-xl">
            Details
          </Label>
          <Textarea
            id={`${id}-details`}
            className="h-44 px-5 text-xl md:text-xl"
            maxLength={200}
            value={event.details}
            onChange={({ target }) => onChange({ details: target.value })}
          />
        </div>
        <p className="text-base text-muted-foreground">
          Shown on the start screen while the booth waits for a guest. With an image, the event
          fills the screen. Without one, the text goes over the live picture.
        </p>
      </div>
      <div className="grid gap-3">
        <div className="grid aspect-3/2 place-items-center overflow-hidden rounded-md bg-card">
          {event.image ? (
            // eslint-disable-next-line @next/next/no-img-element -- already the right size, and local
            <img
              src={`/api/event-image/${event.image}`}
              alt="Event image"
              className="size-full object-contain"
            />
          ) : (
            <p className="text-lg text-muted-foreground">No image</p>
          )}
        </div>
        {error && (
          <Alert variant="destructive">
            <TriangleAlert />
            <AlertTitle className="text-base">{error}</AlertTitle>
          </Alert>
        )}
        <div className="flex gap-3">
          <input
            ref={input}
            type="file"
            aria-label="Choose image"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={({ target }) => {
              const [file] = target.files ?? [];
              target.value = ""; // so the same file can be chosen again
              if (file) upload(file);
            }}
          />
          <Button
            variant="secondary"
            className="h-16 flex-1 text-xl"
            disabled={uploading}
            onClick={() => input.current?.click()}
          >
            <ImagePlus aria-hidden />
            {uploading ? "Adding…" : "Choose image"}
          </Button>
          {event.image && (
            <Button
              variant="outline"
              className="size-16"
              aria-label="Remove image"
              onClick={() => onChange({ image: null })}
            >
              <Trash2 className="size-6" aria-hidden />
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
