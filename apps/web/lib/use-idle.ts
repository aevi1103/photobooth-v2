import { useEffect } from "react";

/** Calls `onIdle` after `ms` without a touch or a key. `onIdle` must keep its identity between renders. */
export function useIdle(active: boolean, ms: number, onIdle: () => void) {
  useEffect(() => {
    if (!active) return;
    let timer: ReturnType<typeof setTimeout>;
    const restart = () => {
      clearTimeout(timer);
      timer = setTimeout(onIdle, ms);
    };
    restart();
    addEventListener("pointerdown", restart);
    addEventListener("keydown", restart);
    return () => {
      clearTimeout(timer);
      removeEventListener("pointerdown", restart);
      removeEventListener("keydown", restart);
    };
  }, [active, ms, onIdle]);
}
