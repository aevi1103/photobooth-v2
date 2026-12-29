import { repeat } from "@/lib/repeat";
import type { Event } from "../lib/booth-machine";

const HEALTH_MS = 3_000;
const HOST_MS = 10_000;

type Listeners = { onSimulated: (simulated: boolean) => void; dispatch: (event: Event) => void };

/** Goes offline at once, but returns only after 10 seconds and two good answers in a row. */
export function watchHealth(atHost: boolean, { onSimulated, dispatch }: Listeners) {
  const since = Date.now();
  let good = 0;
  let stopped = false;
  async function check() {
    const health = await fetch("/api/health")
      .then((response) => response.json())
      .catch(() => null);
    if (stopped) return;
    if (health) onSimulated(health.simulated);
    good = health?.ready ? good + 1 : 0;
    if (!good) dispatch({ type: "OFFLINE" });
    else if (atHost && good >= 2 && Date.now() - since >= HOST_MS) dispatch({ type: "RECOVERED" });
  }
  const stop = repeat(check, HEALTH_MS);
  return () => {
    stopped = true;
    stop();
  };
}
