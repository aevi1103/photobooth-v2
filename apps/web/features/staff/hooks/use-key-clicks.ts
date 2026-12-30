import { useRef } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";

const NUMPAD_DIGIT = /^Numpad(\d)$/;

const keyIgnoringNumLock = ({ code, key }: KeyboardEvent) => NUMPAD_DIGIT.exec(code)?.[1] ?? key;

export function useKeyClicks() {
  const keys = useRef<HTMLDivElement>(null);
  useMountEffect(() => {
    const clickMatchingButton = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const focused = document.activeElement;
      const otherButtonFocused =
        focused instanceof HTMLButtonElement && !keys.current?.contains(focused);
      const key = keyIgnoringNumLock(event);
      if (key === "Enter" && otherButtonFocused) return;
      const buttons = keys.current?.querySelectorAll("button") ?? [];
      const match = [...buttons].find((button) => button.getAttribute("aria-keyshortcuts") === key);
      if (!match) return;
      event.preventDefault();
      match.click();
    };
    addEventListener("keydown", clickMatchingButton);
    return () => removeEventListener("keydown", clickMatchingButton);
  });
  return keys;
}
