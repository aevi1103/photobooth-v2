"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Countdown } from "@/components/booth/countdown";
import { DoneScreen } from "@/components/booth/done-screen";
import { MessageScreen } from "@/components/booth/message-screen";
import { Preview } from "@/components/booth/preview";
import { Review } from "@/components/booth/review";
import { StartScreen } from "@/components/booth/start-screen";
import { CornerHold } from "@/components/staff/corner-hold";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { type Event, reduce, type State } from "@/lib/booth-machine";
import type { GuestSettings } from "@/lib/booth-settings";
import { DEFAULT_COLLAGE } from "@/lib/collage";
import { applyTheme, DEFAULT_THEME } from "@/lib/theme";
import { useIdle } from "@/lib/use-idle";

const HEALTH_MS = 3_000;
const HOST_MS = 10_000;
const IDLE_MS = 45_000;

const ANNOUNCEMENTS: Record<State["name"], string> = {
  start: "Touch to start",
  countdown: "Get ready",
  capturing: "Taking your photo",
  review: "Pick a filter",
  saving: "Saving your photo",
  done: "Thank you!",
  failed: "Let's try that again",
  host: "Please get the host",
};

/** Goes offline at once, but returns only after 10 seconds and two good answers in a row. */
function useHealth(screen: State["name"], dispatch: (event: Event) => void) {
  const [simulated, setSimulated] = useState(false);
  const atHost = screen === "host";

  useEffect(() => {
    const since = Date.now();
    let good = 0;
    let stopped = false;
    async function check() {
      const health = await fetch("/api/health")
        .then((response) => response.json())
        .catch(() => null);
      if (stopped) return;
      if (health) setSimulated(health.simulated);
      good = health?.ready ? good + 1 : 0;
      if (!good) dispatch({ type: "OFFLINE" });
      else if (atHost && good >= 2 && Date.now() - since >= HOST_MS)
        dispatch({ type: "RECOVERED" });
    }
    check();
    const timer = setInterval(check, HEALTH_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [atHost, dispatch]);

  return simulated;
}

const NOT_LOADED: GuestSettings = {
  brightness: 0,
  countdown: 3,
  collage: DEFAULT_COLLAGE,
  filters: [],
  hidden: [],
  event: { title: "", details: "", image: null },
  theme: DEFAULT_THEME,
};

/** What staff chose, read again before each guest. If that fails, the last known look stays. */
function useLook(screen: State["name"]) {
  const [look, setLook] = useState(NOT_LOADED);
  useEffect(() => {
    if (screen !== "start") return;
    fetch("/api/look")
      .then((response) =>
        response.ok ? response.json() : Promise.reject(new Error(`look: ${response.status}`)),
      )
      .then((next: GuestSettings) => {
        setLook(next);
        applyTheme(next.theme);
      })
      .catch((error) => console.error(error));
  }, [screen]);
  return look;
}

const newId = () => crypto.randomUUID();

export function Booth() {
  const [state, dispatch] = useReducer(reduce, { name: "start" });
  const requested = useRef("");
  const simulated = useHealth(state.name, dispatch);
  const look = useLook(state.name);
  const idle = useCallback(() => dispatch({ type: "IDLE" }), []);
  useIdle(state.name === "review" || state.name === "failed", IDLE_MS, idle);

  const capturingId = state.name === "capturing" ? state.id : null;
  useEffect(() => {
    if (!capturingId || requested.current === capturingId) return;
    requested.current = capturingId; // one request per press, even if React runs this twice
    fetch("/api/capture", { method: "POST", body: JSON.stringify({ id: capturingId }) }).then(
      (response) =>
        dispatch(response.ok ? { type: "CAPTURED", nextId: newId() } : { type: "CAPTURE_FAILED" }),
      () => dispatch({ type: "CAPTURE_FAILED" }),
    );
  }, [capturingId]);

  const countdownDone = useCallback(() => dispatch({ type: "COUNTDOWN_DONE" }), []);
  const nextGuest = useCallback(() => dispatch({ type: "DONE_TIMEOUT" }), []);
  const saved = useCallback(() => dispatch({ type: "SAVED" }), []);
  const shots = look.collage.enabled ? look.collage.photos : 1;

  return (
    <main className="guest relative h-dvh overflow-hidden bg-black select-none">
      <Preview />

      {state.name === "start" && (
        <StartScreen
          event={look.event}
          onStart={() => dispatch({ type: "START", id: newId(), shots })}
        />
      )}

      {state.name === "countdown" && (
        <Countdown
          from={look.countdown}
          label={state.shots > 1 ? `Photo ${state.taken.length + 1} of ${state.shots}` : undefined}
          onDone={countdownDone}
        />
      )}

      {state.name === "capturing" && (
        <div className="absolute inset-0 grid place-items-center">
          <Spinner className="size-24 text-white drop-shadow-[0_0_20px_rgb(0_0_0/70%)]" />
        </div>
      )}

      {(state.name === "review" || state.name === "saving") && (
        <Review
          key={state.ids.join()}
          ids={state.ids}
          filter={state.filter}
          look={look}
          saving={state.name === "saving"}
          canRetake={state.name === "review" && !state.retakeUsed}
          onPick={(filter) => dispatch({ type: "PICK", filter })}
          onRetake={() => dispatch({ type: "RETAKE", id: newId() })}
          onDone={() => dispatch({ type: "DONE" })}
          onSaved={saved}
        />
      )}

      {state.name === "done" && <DoneScreen image={look.event.image} onDone={nextGuest} />}

      {state.name === "failed" && (
        <MessageScreen title="Let's try that again">
          <Button size="touch" onClick={() => dispatch({ type: "TRY_AGAIN", id: newId() })}>
            Try again
          </Button>
        </MessageScreen>
      )}

      {state.name === "host" && <MessageScreen title="Please get the host" />}

      {(state.name === "start" || state.name === "host") && <CornerHold />}

      {simulated && (
        <Badge
          variant="destructive"
          className="absolute top-4 left-4 h-8 bg-background px-4 text-base"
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
