import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { EventDetails } from "../types/event";

type Props = { draft: EventDetails; onChange: (part: Partial<EventDetails>) => void };

export function EventFields({ draft, onChange }: Props) {
  const id = useId();
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <Label htmlFor={`${id}-title`} className="text-xl">
          Name
        </Label>
        <Input
          id={`${id}-title`}
          className="h-16 px-5 text-xl md:text-xl"
          maxLength={60}
          autoComplete="off"
          value={draft.title}
          onChange={({ target }) => onChange({ title: target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-date`} className="text-xl">
          Date
        </Label>
        <Input
          id={`${id}-date`}
          type="date"
          className="h-16 px-5 dark:scheme-dark text-xl md:text-xl"
          value={draft.date}
          onChange={({ target }) => onChange({ date: target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor={`${id}-details`} className="text-xl">
          Details
        </Label>
        <Textarea
          id={`${id}-details`}
          className="h-32 px-5 text-xl md:text-xl"
          maxLength={200}
          value={draft.details}
          onChange={({ target }) => onChange({ details: target.value })}
        />
      </div>
      <p className="text-base text-muted-foreground">
        Guests see the name, details and image on the start screen. With an image, the event fills
        the screen. Without one, the text goes over the live picture.
      </p>
    </div>
  );
}
