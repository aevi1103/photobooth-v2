import { ToggleChoice } from "@/components/toggle-choice";
import { useResource } from "@/hooks/use-resource";
import { loadPhoto } from "@/lib/load-photo";
import { isLandscape } from "@/lib/orientation";
import type { FrameOrientation as Choice, Frame } from "../types/collage";

type Props = {
  frame: Frame;
  onChange: (orientation: Choice) => void;
  onPage: (landscape: boolean) => void;
};

async function detectPage(image: string) {
  const picture = await loadPhoto(`/api/event-image/${image}`);
  const landscape = isLandscape(picture);
  picture.close();
  return landscape ? "landscape" : "portrait";
}

const PAGES = { portrait: "Portrait", landscape: "Landscape" };

export function FrameOrientation({ frame, onChange, onPage }: Props) {
  const { value: detected } = useResource(() => detectPage(frame.image));
  const options = { auto: detected ? `Auto (${PAGES[detected]})` : "Auto", ...PAGES };
  return (
    <ToggleChoice
      name="Frame orientation"
      value={frame.orientation}
      options={options}
      className="grid-cols-[3fr_2fr_2fr]"
      onChange={(orientation) => {
        onChange(orientation);
        const page = orientation === "auto" ? detected : orientation;
        if (page) onPage(page === "landscape");
      }}
    />
  );
}
