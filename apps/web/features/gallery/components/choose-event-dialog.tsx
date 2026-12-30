import { useState } from "react";
import { Choice } from "@/components/choice";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Props = {
  title: string;
  confirm: string;
  explain: (event: string) => string;
  options: Record<string, string>;
  first: string;
  working: boolean;
  error: string;
  onConfirm: (event: string) => void;
  onClose: () => void;
};

export function ChooseEventDialog(props: Props) {
  const { title, confirm, explain, options, first, working, error, onConfirm, onClose } = props;
  const [event, setEvent] = useState(first);
  return (
    <Dialog open onOpenChange={(open) => !open && !working && onClose()}>
      <DialogContent showCloseButton={false} className="gap-5 select-none sm:max-w-xl">
        <DialogTitle className="text-2xl">{title}</DialogTitle>
        <Choice name="Event" value={event} options={options} onChange={setEvent} />
        <DialogDescription className="text-lg">{explain(event)}</DialogDescription>
        {error && <ErrorAlert>{error}</ErrorAlert>}
        <div className="flex justify-end gap-3">
          <Button
            variant="outline"
            className="h-16 px-10 text-xl"
            disabled={working}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            className="h-16 px-10 text-xl"
            disabled={working}
            onClick={() => onConfirm(event)}
          >
            {confirm}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
