import { CloudOff, CloudUpload, FolderInput } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Selection } from "../hooks/use-selection";

type Props = {
  selection: Selection;
  total: number;
  working: boolean;
  canUpload: boolean;
  onUpload: () => void;
  onMove: () => void;
  onRemove: () => void;
};

const BUTTON = "h-14 px-5 text-lg";

export function SelectionBar(props: Props) {
  const { selection, total, working, canUpload, onUpload, onMove, onRemove } = props;
  const { length } = selection.photos;
  const disabled = working || !length;
  return (
    <div className="flex items-center gap-3">
      <p role="status" className="min-w-32 text-lg">
        {length ? `${length} selected` : `${total} ${total === 1 ? "photo" : "photos"}`}
      </p>
      <Button variant="ghost" className={BUTTON} disabled={!total} onClick={selection.selectAll}>
        Select all
      </Button>
      <Button variant="ghost" className={BUTTON} disabled={!length} onClick={selection.clear}>
        Clear
      </Button>
      <Button className={`ml-auto ${BUTTON}`} disabled={disabled || !canUpload} onClick={onUpload}>
        <CloudUpload aria-hidden />
        Upload
      </Button>
      <Button variant="secondary" className={BUTTON} disabled={disabled} onClick={onMove}>
        <FolderInput aria-hidden />
        Move to event
      </Button>
      <Button
        variant="outline"
        className={BUTTON}
        disabled={disabled || !canUpload}
        onClick={onRemove}
      >
        <CloudOff aria-hidden />
        Remove from cloud
      </Button>
    </div>
  );
}
