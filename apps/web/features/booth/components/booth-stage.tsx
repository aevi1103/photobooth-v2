"use client";

import { IdleTimer } from "@/components/idle-timer";
import { Badge } from "@/components/ui/badge";
import { ANNOUNCEMENTS } from "../constants/announcements";
import { useBoothStore } from "../stores/booth-store";
import { BoothScreen } from "./booth-screen";
import { CornerHold } from "./corner-hold";
import { HealthWatch } from "./health-watch";
import { LiveStage } from "./live-stage";
import { StaffShortcut } from "./staff-shortcut";

const IDLE_MS = 45_000;

export function BoothStage() {
  const name = useBoothStore((state) => state.screen.name);
  const orientation = useBoothStore((state) => state.settings.orientation);
  const simulated = useBoothStore((state) => state.simulated);
  const dispatch = useBoothStore((state) => state.dispatch);
  const atStart = name === "start";
  const atHost = name === "host";
  const posing = name === "countdown" || name === "capturing";
  const waitsForGuest = name === "review" || name === "failed";

  return (
    <main className="guest relative h-dvh overflow-hidden bg-background select-none">
      <LiveStage orientation={orientation} posing={posing} />
      <HealthWatch key={atHost ? "host" : "guest"} atHost={atHost} />
      {waitsForGuest && <IdleTimer ms={IDLE_MS} onIdle={() => dispatch({ type: "IDLE" })} />}
      <BoothScreen />
      {(atStart || atHost) && <CornerHold />}
      <StaffShortcut />
      {simulated && (
        <Badge
          variant="destructive"
          className="absolute top-4 left-4 h-8 bg-background dark:bg-background px-4 text-base"
        >
          Simulated camera
        </Badge>
      )}
      <p role="status" className="sr-only">
        {ANNOUNCEMENTS[name]}
      </p>
    </main>
  );
}
