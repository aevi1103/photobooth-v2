"use client";

import { ImagePlus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { type UploadResult, uploadImage } from "@/lib/upload-image";

type Props = {
  image: string | null;
  large?: boolean;
  upload?: (file: File) => Promise<UploadResult>;
  onChange: (image: string | null, boxes?: number) => void;
  onSignedOut: () => void;
};

export function ImagePicker({
  image,
  large,
  upload = (file) => uploadImage(file, large),
  onChange,
  onSignedOut,
}: Props) {
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  async function add(file: File) {
    setUploading(true);
    setError("");
    const result = await upload(file);
    setUploading(false);
    if (result === "signed-out") return onSignedOut();
    if ("error" in result) return setError(result.error);
    onChange(result.id, result.boxes);
  }

  return (
    <div className="grid gap-3">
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
            if (file) add(file);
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
