import type { FilterId } from "@/lib/filters";

export type State =
  | { name: "start" }
  | { name: "countdown"; id: string; attempt: 1 | 2; retakeUsed: boolean }
  | { name: "capturing"; id: string; attempt: 1 | 2; retakeUsed: boolean }
  | { name: "review"; id: string; filter: FilterId; retakeUsed: boolean }
  | { name: "saving"; id: string; filter: FilterId }
  | { name: "done" }
  | { name: "failed"; retakeUsed: boolean }
  | { name: "host" };

export type Event =
  | { type: "START" | "RETAKE" | "TRY_AGAIN"; id: string }
  | {
      type:
        | "COUNTDOWN_DONE"
        | "CAPTURED"
        | "CAPTURE_FAILED"
        | "DONE"
        | "SAVED"
        | "IDLE"
        | "DONE_TIMEOUT"
        | "OFFLINE"
        | "RECOVERED";
    }
  | { type: "PICK"; filter: FilterId };

/** Events that don't fit the current screen change nothing, so a double tap is harmless. */
export function reduce(state: State, event: Event): State {
  switch (state.name) {
    case "start":
      if (event.type === "START") return { name: "countdown", id: event.id, attempt: 1, retakeUsed: false };
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "countdown":
      if (event.type === "COUNTDOWN_DONE") return { ...state, name: "capturing" };
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "capturing": {
      const { id, attempt, retakeUsed } = state;
      if (event.type === "CAPTURED") return { name: "review", id, filter: "none", retakeUsed };
      if (event.type === "CAPTURE_FAILED") return attempt === 1 ? { name: "failed", retakeUsed } : { name: "host" };
      return state;
    }
    case "review":
      if (event.type === "PICK") return { ...state, filter: event.filter };
      if (event.type === "DONE" || event.type === "IDLE") return { name: "saving", id: state.id, filter: state.filter };
      if (event.type === "RETAKE" && !state.retakeUsed) {
        return { name: "countdown", id: event.id, attempt: 1, retakeUsed: true };
      }
      return state;
    case "saving":
      return event.type === "SAVED" ? { name: "done" } : state;
    case "done":
      return event.type === "DONE_TIMEOUT" ? { name: "start" } : state;
    case "failed":
      if (event.type === "TRY_AGAIN") {
        return { name: "countdown", id: event.id, attempt: 2, retakeUsed: state.retakeUsed };
      }
      if (event.type === "IDLE") return { name: "start" };
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "host":
      return event.type === "RECOVERED" ? { name: "start" } : state;
  }
}
