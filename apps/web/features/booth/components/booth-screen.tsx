"use client";

import { Button } from "@/components/ui/button";
import { shotCount } from "@/features/collage/lib/collage";
import { useBoothStore } from "../stores/booth-store";
import { Capturing } from "./capturing";
import { Countdown } from "./countdown";
import { DoneScreen } from "./done-screen";
import { MessageScreen } from "./message-screen";
import { Review } from "./review";
import { StartScreen } from "./start-screen";

export function BoothScreen() {
  const screen = useBoothStore((state) => state.screen);
  const { collage, countdown, event } = useBoothStore((state) => state.settings);
  const refreshSettings = useBoothStore((state) => state.refreshSettings);
  const dispatch = useBoothStore((state) => state.dispatch);
  const newId = () => crypto.randomUUID();

  switch (screen.name) {
    case "start":
      return (
        <StartScreen
          event={event}
          onShown={refreshSettings}
          onStart={() => dispatch({ type: "START", id: newId(), shots: shotCount(collage) })}
        />
      );
    case "countdown":
      return (
        <Countdown
          key={screen.id}
          from={countdown}
          label={
            screen.shots > 1 ? `Photo ${screen.taken.length + 1} of ${screen.shots}` : undefined
          }
          onDone={() => dispatch({ type: "COUNTDOWN_DONE" })}
        />
      );
    case "capturing":
      return <Capturing key={screen.id} id={screen.id} />;
    case "review":
    case "saving":
      return <Review key={screen.ids.join()} screen={screen} />;
    case "done":
      return (
        <DoneScreen
          id={screen.id}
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
