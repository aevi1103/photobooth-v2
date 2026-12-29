"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { uploadEventImage } from "../services/upload-event-image";

type Props = {
  image: string | null;
  onChange: (image: string | null) => void;
  onSignedOut: () => void;
};

export function EventImageField({ image, onChange, onSignedOut }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function upload(file: File) {
    setUploading(true);
    setError("");
    const result = await uploadEventImage(file);
    setUploading(false);
    if (result === "signed-out") return onSignedOut();
    if ("error" in result) return setError(result.error);
    onChange(result.id);
  }

  return (
    <div className="grid gap-3">
      <div className="grid aspect-3/2 place-items-center overflow-hidden rounded-md bg-card">
        {image ? (
          <img
            src={`/api/event-image/${image}`}
            alt="Event image"
            className="size-full object-contain"
          />
        ) : (
          <p className="text-lg text-muted-foreground">No image</p>
        )}
      </div>
      {error && <ErrorAlert>{error}</ErrorAlert>}
      <div className="flex gap-3">
        <input
          ref={input}
          type="file"
          aria-label="Choose image"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={({ target }) => {
            const [file] = target.files ?? [];
            const allowSameFileAgain = () => {
              target.value = "";
            };
            allowSameFileAgain();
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
        {image && (
          <Button
            variant="outline"
            className="size-16"
            aria-label="Remove image"
            onClick={() => onChange(null)}
          >
            <Trash2 className="size-6" aria-hidden />
          </Button>
        )}
      </div>
    </div>
  );
}
