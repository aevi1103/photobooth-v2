import { ImagePicker } from "@/components/image-picker";

type Props = {
  image: string | null;
  onChange: (image: string | null) => void;
  onSignedOut: () => void;
};

export function EventImageField({ image, onChange, onSignedOut }: Props) {
  return (
    <div className="grid gap-3">
      {image ? (
        <img
          src={`/api/event-image/${image}`}
          alt="Event image"
          className="max-h-[26rem] max-w-full justify-self-center rounded-md"
        />
      ) : (
        <div className="grid aspect-3/2 place-items-center rounded-md bg-card">
          <p className="text-lg text-muted-foreground">No image</p>
        </div>
      )}
      <ImagePicker image={image} onChange={onChange} onSignedOut={onSignedOut} />
      <p className="text-base text-muted-foreground">
        Landscape, portrait or square: guests see the whole image, as large as it fits.
      </p>
    </div>
  );
}
