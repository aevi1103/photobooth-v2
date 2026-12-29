import { useId } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { BoothEvent } from "../types/event";
import { EventImageField } from "./event-image-field";

type Props = {
  event: BoothEvent;
  onChange: (part: Partial<BoothEvent>) => void;
  onSignedOut: () => void;
};

export function EventPanel({ event, onChange, onSignedOut }: Props) {
  const id = useId();
  return (
    <div className="grid grid-cols-2 items-start gap-6 p-1">
      <div className="grid gap-5">
        <div className="grid gap-2">
          <Label htmlFor={`${id}-title`} className="text-xl">
            Title
          </Label>
          <Input
            id={`${id}-title`}
            className="h-16 px-5 text-xl md:text-xl"
            maxLength={60}
            autoComplete="off"
            value={event.title}
            onChange={({ target }) => onChange({ title: target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor={`${id}-details`} className="text-xl">
            Details
          </Label>
          <Textarea
            id={`${id}-details`}
            className="h-44 px-5 text-xl md:text-xl"
            maxLength={200}
            value={event.details}
            onChange={({ target }) => onChange({ details: target.value })}
          />
        </div>
        <p className="text-base text-muted-foreground">
          Shown on the start screen while the booth waits for a guest. With an image, the event
          fills the screen. Without one, the text goes over the live picture.
        </p>
      </div>
      <EventImageField
        image={event.image}
        onChange={(image) => onChange({ image })}
        onSignedOut={onSignedOut}
      />
    </div>
  );
}
