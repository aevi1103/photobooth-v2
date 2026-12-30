import { cn } from "cn";
import { ArrowLeft, Camera, Images, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Command } from "../services/staff-api";

type Props = { working: boolean; onCommand: (command: Command) => void; onLeave: () => void };

export function StaffHeader({ working, onCommand, onLeave }: Props) {
  return (
    <header className="flex items-center gap-4">
      <h1 className="mr-auto font-heading text-4xl font-bold">Staff</h1>
      <Link
        href="/gallery"
        className={cn(buttonVariants({ variant: "secondary", size: "touch" }), "h-16 text-xl")}
      >
        <Images aria-hidden />
        Gallery
      </Link>
      <Button
        variant="secondary"
        size="touch"
        className="h-16 text-xl"
        disabled={working}
        onClick={() => onCommand("reconnect")}
      >
        <RefreshCw aria-hidden />
        Reconnect camera
      </Button>
      <Button
        size="touch"
        className="h-16 text-xl"
        disabled={working}
        onClick={() => onCommand("test-shot")}
      >
        <Camera aria-hidden />
        Test shot
      </Button>
      <Button variant="outline" size="touch" className="h-16 text-xl" onClick={onLeave}>
        <ArrowLeft aria-hidden />
        Back to booth
      </Button>
    </header>
  );
}
