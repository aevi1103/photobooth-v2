import { ImagePicker } from "@/components/image-picker";

type Props = {
  image: string | null;
  onChange: (image: string | null) => void;
  onSignedOut: () => void;
};

export function EventImageField({ image, onChange, onSignedOut }: Props) {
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
      <ImagePicker image={image} onChange={onChange} onSignedOut={onSignedOut} />
    </div>
  );
}
