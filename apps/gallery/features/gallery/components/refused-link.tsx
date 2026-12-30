import type { LinkState } from "../lib/link-state";
import { Message } from "./message";

const REFUSED = {
  gone: { title: "This link does not work", text: "It was turned off or replaced by a newer one." },
  expired: { title: "This link has expired", text: "Ask for a new one to see the photos." },
  taken: {
    title: "Already opened on another device",
    text: "This link works only in the browser that opened it first. Ask for a new one if that was not you.",
  },
};

export function RefusedLink({ state }: { state: LinkState }) {
  const { title, text } = REFUSED[state === "expired" || state === "taken" ? state : "gone"];
  return <Message title={title}>{text}</Message>;
}
