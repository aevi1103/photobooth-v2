import type { ComponentProps } from "react";
import { Checkbox } from "@/components/ui/checkbox";

export function FilterCheckbox(props: ComponentProps<typeof Checkbox>) {
  return (
    <label className="grid size-16 place-items-center">
      <Checkbox className="size-8 [&_svg]:size-6!" {...props} />
    </label>
  );
}
