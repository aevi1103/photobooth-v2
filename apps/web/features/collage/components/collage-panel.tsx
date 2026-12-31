import { ToggleChoice } from "@/components/toggle-choice";
import type { Orientation } from "@/lib/orientation";
import { makesPrint, modeOf } from "../lib/collage";
import type { Collage, Font, Mode } from "../types/collage";
import { CollageFrame } from "./collage-frame";
import { CollageSample } from "./collage-sample";
import { CollageSettings } from "./collage-settings";

const GUESTS_GET: Record<Mode, string> = { photo: "One photo", collage: "Collage", frame: "Frame" };
const STRIPS_NOTE = "One 4x6 inch print, cut into two strips.";
const POLAROID_NOTE =
  "The whole 4x6 inch print is the polaroid, with the upright middle of the photo.";
const FULL_NOTE = "One full 4x6 inch print.";
const FRAME_NOTE = "One 4x6 inch print, with the newest photo in every box.";
const NO_PRINT = {
  photo: "Guests get one photo, without a border or title.",
  frame: "Choose a frame image. Until then, guests get one photo.",
};

type Props = {
  collage: Collage;
  title: string;
  font: Font;
  photoId: string | undefined;
  orientation: Orientation;
  onChange: (collage: Collage) => void;
  onSignedOut: () => void;
};

export function CollagePanel({ collage, onChange, onSignedOut, ...sample }: Props) {
  const mode = modeOf(collage);
  const notes = {
    photo: POLAROID_NOTE,
    collage: collage.full ? FULL_NOTE : STRIPS_NOTE,
    frame: FRAME_NOTE,
  };
  const change = (part: Partial<Collage>) => onChange({ ...collage, ...part });
  return (
    <div className="grid h-full grid-cols-[3fr_2fr] grid-rows-[minmax(0,1fr)] gap-6">
      <div data-scrolls className="grid content-start gap-4 overflow-y-auto p-1 pr-4">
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
          <CollageSettings
            collage={collage}
            title={sample.title}
            font={sample.font}
            orientation={sample.orientation}
            onChange={change}
            onSignedOut={onSignedOut}
          />
        )}
      </div>
      {mode !== "collage" && !makesPrint(collage) ? (
        <p className="self-center text-center text-lg text-muted-foreground">{NO_PRINT[mode]}</p>
      ) : (
        <div className="grid content-start justify-items-center gap-3 py-1">
          <CollageSample collage={collage} {...sample} />
          <p className="text-center text-base text-muted-foreground">{notes[mode]}</p>
        </div>
      )}
    </div>
  );
}
