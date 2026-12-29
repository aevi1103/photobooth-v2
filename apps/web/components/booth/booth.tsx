"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { Countdown } from "@/components/booth/countdown";
import { MessageScreen } from "@/components/booth/message-screen";
import { Preview } from "@/components/booth/preview";
import { Review } from "@/components/booth/review";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { CornerHold } from "@/components/staff/corner-hold";
import { type Event, reduce, type State } from "@/lib/booth-machine";
import type { BoothLook } from "@/lib/look";
import { useIdle } from "@/lib/use-idle";

const HEALTH_MS = 3_000;
const HOST_MS = 10_000;
const DONE_MS = 5_000;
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
      else if (atHost && good >= 2 && Date.now() - since >= HOST_MS) dispatch({ type: "RECOVERED" });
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

/** What staff chose, read again before each guest. If that fails, the last known look stays. */
function useLook(screen: State["name"]) {
  const [look, setLook] = useState<BoothLook>({ brightness: 0, filters: [] });
  useEffect(() => {
    if (screen !== "start") return;
    fetch("/api/look")
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`look: ${response.status}`))))
      .then(setLook)
      .catch((error) => console.error(error));
  }, [screen]);
  return look;
}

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
      (response) => dispatch({ type: response.ok ? "CAPTURED" : "CAPTURE_FAILED" }),
      () => dispatch({ type: "CAPTURE_FAILED" }),
    );
  }, [capturingId]);

  useEffect(() => {
    if (state.name !== "done") return;
    const timer = setTimeout(() => dispatch({ type: "DONE_TIMEOUT" }), DONE_MS);
    return () => clearTimeout(timer);
  }, [state.name]);

  const countdownDone = useCallback(() => dispatch({ type: "COUNTDOWN_DONE" }), []);
  const saved = useCallback(() => dispatch({ type: "SAVED" }), []);
  const newId = () => crypto.randomUUID();

  return (
    <main className="relative h-dvh overflow-hidden bg-black select-none">
      <Preview />

      {state.name === "start" && (
        <button
          type="button"
          onClick={() => dispatch({ type: "START", id: newId() })}
          className="group absolute inset-0 flex items-end justify-center bg-linear-to-t from-black/70 to-transparent to-50% pb-16 outline-none"
        >
          <span className="rounded-full bg-white px-16 py-8 font-heading text-6xl font-bold text-black shadow-2xl group-focus-visible:ring-8 group-focus-visible:ring-ring group-active:scale-95 motion-safe:transition-transform">
            Touch to start
          </span>
        </button>
      )}

      {state.name === "countdown" && <Countdown onDone={countdownDone} />}

      {state.name === "capturing" && (
        <div className="absolute inset-0 grid place-items-center">
          <Spinner className="size-24 text-white drop-shadow-[0_0_20px_rgb(0_0_0/70%)]" />
        </div>
      )}

      {(state.name === "review" || state.name === "saving") && (
        <Review
          key={state.id}
          id={state.id}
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

      {state.name === "done" && <MessageScreen title="Thank you!" />}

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
        <Badge variant="destructive" className="absolute top-4 left-4 h-8 bg-background px-4 text-base">
          Simulated camera
        </Badge>
      )}
      <p role="status" className="sr-only">
        {ANNOUNCEMENTS[state.name]}
      </p>
    </main>
  );
}
