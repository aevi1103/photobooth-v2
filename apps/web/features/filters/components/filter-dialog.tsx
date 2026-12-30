import { cn } from "cn";
import type { ComponentProps } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { isAlwaysShown } from "../lib/filter-list";
import { findFilter, withBrightness } from "../lib/look";
import type { CustomFilter } from "../types/look";
import { FilterActions } from "./filter-actions";
import { FilterFields } from "./filter-fields";
import { LookPreview } from "./look-preview";

type Props = ComponentProps<typeof FilterActions> & {
  id: string;
  brightness: number;
  photoId: string | undefined;
  shown: boolean;
  error: string;
  onShow: (shown: boolean) => void;
  onChange: (part: Partial<CustomFilter>) => void;
};

export function FilterDialog(props: Props) {
  const { id, brightness, photoId, shown, error, onShow, onChange, ...actions } = props;
  const { custom, saving, onCancel } = actions;
  const filter = findFilter(id, custom ? [custom] : []);

  return (
    <Dialog open disablePointerDismissal onOpenChange={(open) => !open && !saving && onCancel()}>
      <DialogContent
        showCloseButton={false}
        className={cn(
          "max-h-[calc(100dvh-2rem)] items-start gap-x-6 gap-y-3 overflow-y-auto select-none",
          custom
            ? "grid-cols-[minmax(0,1fr)_26rem] sm:max-w-[min(100%-2rem,(100dvh-18rem)*1.5+30.5rem)]"
            : "sm:max-w-2xl",
        )}
      >
        <div className="grid gap-3">
          <DialogTitle className="truncate text-2xl leading-tight">
            {filter.name || "No name"}
          </DialogTitle>
          <LookPreview photoId={photoId} look={withBrightness(filter, brightness)} />
          <label className="flex h-16 items-center gap-4 text-xl">
            <Checkbox
              className="size-8 [&_svg]:size-6!"
              checked={shown}
              disabled={isAlwaysShown(id)}
              onCheckedChange={onShow}
            />
            Guests can pick it
          </label>
          {error && <ErrorAlert>{error}</ErrorAlert>}
          <FilterActions {...actions} />
        </div>
        {custom && <FilterFields filter={custom} onChange={onChange} />}
      </DialogContent>
    </Dialog>
  );
}
