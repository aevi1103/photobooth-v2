import { ToggleChoice } from "@/components/toggle-choice";
import { makesPrint, modeOf } from "../lib/collage";
import type { Collage, Mode } from "../types/collage";
import { CollageFrame } from "./collage-frame";
import { CollageSample } from "./collage-sample";
import { CollageStrip } from "./collage-strip";

const GUESTS_GET: Record<Mode, string> = { photo: "One photo", collage: "Collage", frame: "Frame" };
const NO_PRINT = {
  photo: "Guests get one photo. The other settings are only for a collage.",
  frame: "Choose a frame image. Until then, guests get one photo.",
};

type Props = {
  collage: Collage;
  title: string;
  font: string;
  photoId: string | undefined;
  onChange: (collage: Collage) => void;
  onSignedOut: () => void;
};

export function CollagePanel({ collage, title, font, photoId, onChange, onSignedOut }: Props) {
  const mode = modeOf(collage);
  const change = (part: Partial<Collage>) => onChange({ ...collage, ...part });
  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-4">
        <ToggleChoice
          name="Guests get"
          value={mode}
          options={GUESTS_GET}
          className="grid-cols-3"
          onChange={(next) => change({ enabled: next !== "photo", framed: next === "frame" })}
        />
        {mode === "frame" ? (
          <CollageFrame
            frame={collage.frame}
            onChange={(frame) => change({ frame })}
            onSignedOut={onSignedOut}
          />
        ) : (
          <div inert={mode === "photo"} className="grid gap-4 inert:opacity-50">
            <CollageStrip collage={collage} onChange={change} onSignedOut={onSignedOut} />
          </div>
        )}
      </div>
      {mode !== "collage" && !makesPrint(collage) ? (
        <p className="self-center text-center text-lg text-muted-foreground">{NO_PRINT[mode]}</p>
      ) : (
        <div className="grid justify-items-center gap-3">
          <CollageSample collage={collage} title={title} font={font} photoId={photoId} />
          <p className="text-center text-base text-muted-foreground">
            {mode === "frame"
              ? "One 4x6 inch print, with the newest photo in every box."
              : "One 4x6 inch print, cut down the middle into two strips. The title comes from the Event tab."}
          </p>
        </div>
      )}
    </div>
  );
}
