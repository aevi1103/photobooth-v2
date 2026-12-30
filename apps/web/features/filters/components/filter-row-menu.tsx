import { ContextMenuContent, ContextMenuItem } from "@photobooth/photos/context-menu";
import { Pencil, Star, Trash2 } from "lucide-react";

type Props = {
  isCustom: boolean;
  isDefault: boolean;
  onOpen: () => void;
  onSetDefault: () => void;
  onDelete: () => void;
};

const ITEM = "h-14 px-4 text-lg [&_svg]:size-5!";

export function FilterRowMenu({ isCustom, isDefault, onOpen, onSetDefault, onDelete }: Props) {
  return (
    <ContextMenuContent>
      <ContextMenuItem className={ITEM} onClick={onOpen}>
        <Pencil aria-hidden />
        Open
      </ContextMenuItem>
      <ContextMenuItem className={ITEM} disabled={isDefault} onClick={onSetDefault}>
        <Star aria-hidden />
        Set as default
      </ContextMenuItem>
      {isCustom && (
        <ContextMenuItem className={ITEM} variant="destructive" onClick={onDelete}>
          <Trash2 aria-hidden />
          Delete
        </ContextMenuItem>
      )}
    </ContextMenuContent>
  );
}
