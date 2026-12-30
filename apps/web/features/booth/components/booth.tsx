"use client";

import { useReducer, useState } from "react";
import { IdleTimer } from "@/components/idle-timer";
import { Badge } from "@/components/ui/badge";
import { ANNOUNCEMENTS } from "../constants/announcements";
import { useGuestSettings } from "../hooks/use-guest-settings";
import { reduce } from "../lib/booth-machine";
import type { GuestSettings } from "../types/guest-settings";
import { BoothScreen } from "./booth-screen";
import { CornerHold } from "./corner-hold";
import { HealthWatch } from "./health-watch";
import { LiveStage } from "./live-stage";
import { StaffShortcut } from "./staff-shortcut";

const IDLE_MS = 45_000;

export function Booth({ initialSettings }: { initialSettings: GuestSettings }) {
  const [state, dispatch] = useReducer(reduce, { name: "start" });
  const [simulated, setSimulated] = useState(false);
  const { settings, refresh } = useGuestSettings(initialSettings);
  const atStart = state.name === "start";
  const atHost = state.name === "host";
  const posing = state.name === "countdown" || state.name === "capturing";
  const waitsForGuest = state.name === "review" || state.name === "failed";

  return (
    <main className="guest relative h-dvh overflow-hidden bg-background select-none">
      <LiveStage
        orientation={settings.orientation}
        posing={posing}
        covered={!posing && !(atStart && !settings.event.image)}
      />
      <HealthWatch
        key={atHost ? "host" : "guest"}
        atHost={atHost}
        onSimulated={setSimulated}
        dispatch={dispatch}
      />
      {waitsForGuest && <IdleTimer ms={IDLE_MS} onIdle={() => dispatch({ type: "IDLE" })} />}
      <BoothScreen state={state} settings={settings} onStartShown={refresh} dispatch={dispatch} />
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
        {ANNOUNCEMENTS[state.name]}
      </p>
    </main>
  );
}
