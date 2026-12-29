import type { State } from "../lib/booth-machine";

export const ANNOUNCEMENTS: Record<State["name"], string> = {
  start: "Touch to start",
  countdown: "Get ready",
  capturing: "Taking your photo",
  review: "Pick a filter",
  saving: "Saving your photo",
  done: "Thank you!",
  failed: "Let's try that again",
  host: "Please get the host",
};
