/** A guest gets `shots` photos, more than one for a collage. `taken` holds the ids of those that are done. */
type Series = { taken: string[]; shots: number; retakeUsed: boolean };
/**
 * `filter` is null until the guest picks one: the event's default filter.
 * The `id` of `done` is that of the finished picture, or null if it could not be made.
 */
export type State =
  | { name: "start" }
  | ({ name: "countdown" | "capturing"; id: string; attempt: 1 | 2 } & Series)
  | { name: "review"; ids: string[]; filter: string | null; retakeUsed: boolean }
  | { name: "saving"; ids: string[]; filter: string | null }
  | { name: "done"; id: string | null }
  | ({ name: "failed" } & Series)
  | { name: "host" };

export type Event =
  | { type: "START"; id: string; shots: number }
  | { type: "RETAKE" | "TRY_AGAIN"; id: string }
  | { type: "CAPTURED"; nextId: string }
  | {
      type:
        | "COUNTDOWN_DONE"
        | "CAPTURE_FAILED"
        | "DONE"
        | "IDLE"
        | "DONE_TIMEOUT"
        | "OFFLINE"
        | "RECOVERED";
    }
  | { type: "SAVED"; id: string | null }
  | { type: "PICK"; filter: string };

/** Events that don't fit the current screen change nothing, so a double tap is harmless. */
export function reduce(state: State, event: Event): State {
  switch (state.name) {
    case "start":
      if (event.type === "START") {
        return {
          name: "countdown",
          id: event.id,
          taken: [],
          shots: event.shots,
          attempt: 1,
          retakeUsed: false,
        };
      }
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "countdown":
      if (event.type === "COUNTDOWN_DONE") return { ...state, name: "capturing" };
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "capturing": {
      const { id, attempt, taken, shots, retakeUsed } = state;
      if (event.type === "CAPTURED") {
        const ids = [...taken, id];
        if (ids.length >= shots) return { name: "review", ids, filter: null, retakeUsed };
        return { name: "countdown", id: event.nextId, taken: ids, shots, attempt: 1, retakeUsed };
      }
      if (event.type === "CAPTURE_FAILED") {
        return attempt === 1 ? { name: "failed", taken, shots, retakeUsed } : { name: "host" };
      }
      return state;
    }
    case "review":
      if (event.type === "PICK") return { ...state, filter: event.filter };
      if (event.type === "DONE" || event.type === "IDLE")
        return { name: "saving", ids: state.ids, filter: state.filter };
      if (event.type === "RETAKE" && !state.retakeUsed) {
        return {
          name: "countdown",
          id: event.id,
          taken: [],
          shots: state.ids.length,
          attempt: 1,
          retakeUsed: true,
        };
      }
      return state;
    case "saving":
      return event.type === "SAVED" ? { name: "done", id: event.id } : state;
    case "done":
      return event.type === "DONE_TIMEOUT" ? { name: "start" } : state;
    case "failed":
      if (event.type === "TRY_AGAIN") {
        return { ...state, name: "countdown", id: event.id, attempt: 2 };
      }
      if (event.type === "IDLE") return { name: "start" };
      if (event.type === "OFFLINE") return { name: "host" };
      return state;
    case "host":
      return event.type === "RECOVERED" ? { name: "start" } : state;
  }
}
