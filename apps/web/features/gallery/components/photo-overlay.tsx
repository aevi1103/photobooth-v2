import { CloudCheck, CloudOff, CloudUpload } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import type { CloudState } from "../types/sharing";

type Props = {
  label: string;
  selected: boolean;
  state: CloudState | undefined;
  onToggle: () => void;
};

const STATES = {
  uploaded: { icon: CloudCheck, text: "Uploaded" },
  waiting: { icon: CloudUpload, text: "Waiting" },
  removing: { icon: CloudOff, text: "Removing" },
};

function CloudLabel({ state }: { state: CloudState }) {
  const { icon: Icon, text } = STATES[state];
  return (
    <span className="pointer-events-none absolute top-3 right-3 flex items-center gap-1.5 rounded-full bg-black/65 px-2.5 py-1 text-sm text-white">
      <Icon aria-hidden className="size-4" />
      {text}
    </span>
  );
}

export function PhotoOverlay({ label, selected, state, onToggle }: Props) {
  return (
    <>
      <Checkbox
        aria-label={`Select ${label}`}
        checked={selected}
        onCheckedChange={onToggle}
        className="absolute top-3 left-3 size-8 border-white bg-black/50 dark:bg-black/50 [&_svg]:size-6!"
      />
      {state && <CloudLabel state={state} />}
    </>
  );
}
