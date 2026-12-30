"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { ListedEvent } from "../types/event";

type Props = { event: ListedEvent; disabled: boolean; onDelete: () => void };

const reasonToKeep = ({ current, photos }: ListedEvent) => {
  if (current) return "The current event cannot be deleted.";
  return photos ? "An event with photos cannot be deleted." : null;
};

export function EventDelete({ event, disabled, onDelete }: Props) {
  const [asking, setAsking] = useState(false);
  const reason = reasonToKeep(event);
  if (reason) return <p className="text-base text-muted-foreground">{reason}</p>;
  return (
    <Button
      variant={asking ? "destructive" : "outline"}
      className="h-16 px-6 text-xl"
      disabled={disabled}
      onClick={() => (asking ? onDelete() : setAsking(true))}
    >
      <Trash2 aria-hidden />
      {asking ? "Press again to delete" : "Delete"}
    </Button>
  );
}
