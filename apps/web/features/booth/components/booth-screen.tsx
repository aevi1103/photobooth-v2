"use client";

import { Button } from "@/components/ui/button";
import { shotCount } from "@/features/collage/lib/collage";
import type { Event, State } from "../lib/booth-machine";
import type { GuestSettings } from "../types/guest-settings";
import { Capturing } from "./capturing";
import { Countdown } from "./countdown";
import { DoneScreen } from "./done-screen";
import { MessageScreen } from "./message-screen";
import { Review } from "./review";
import { StartScreen } from "./start-screen";

type Props = {
  state: State;
  settings: GuestSettings;
  onStartShown: () => void;
  dispatch: (event: Event) => void;
};

export function BoothScreen({ state, settings, onStartShown, dispatch }: Props) {
  const { collage, countdown, event } = settings;
  const newId = () => crypto.randomUUID();

  switch (state.name) {
    case "start":
      return (
        <StartScreen
          event={event}
          onShown={onStartShown}
          onStart={() => dispatch({ type: "START", id: newId(), shots: shotCount(collage) })}
        />
      );
    case "countdown":
      return (
        <Countdown
          key={state.id}
          from={countdown}
          label={state.shots > 1 ? `Photo ${state.taken.length + 1} of ${state.shots}` : undefined}
          onDone={() => dispatch({ type: "COUNTDOWN_DONE" })}
        />
      );
    case "capturing":
      return <Capturing key={state.id} id={state.id} dispatch={dispatch} />;
    case "review":
    case "saving":
      return (
        <Review key={state.ids.join()} state={state} settings={settings} dispatch={dispatch} />
      );
    case "done":
      return (
        <DoneScreen
          id={state.id}
          image={event.image}
          onDone={() => dispatch({ type: "DONE_TIMEOUT" })}
        />
      );
    case "failed":
      return (
        <MessageScreen title="Let's try that again">
          <Button size="touch" onClick={() => dispatch({ type: "TRY_AGAIN", id: newId() })}>
            Try again
          </Button>
        </MessageScreen>
      );
    case "host":
      return <MessageScreen title="Please get the host" />;
  }
}
