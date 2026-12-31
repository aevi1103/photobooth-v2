import { cn } from "cn";
import { ArrowLeft, Camera, Images, RefreshCw } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { useDashboardStore } from "../stores/dashboard-store";

export function StaffHeader({ onLeave }: { onLeave: () => void }) {
  const working = useDashboardStore((state) => state.working);
  const command = useDashboardStore((state) => state.command);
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
        onClick={() => command("reconnect")}
      >
        <RefreshCw aria-hidden />
        Reconnect camera
      </Button>
      <Button
        size="touch"
        className="h-16 text-xl"
        disabled={working}
        onClick={() => command("test-shot")}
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
