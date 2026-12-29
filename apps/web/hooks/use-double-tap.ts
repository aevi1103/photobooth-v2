import { type PointerEvent, useRef } from "react";

const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 24;
const NO_TAP = { at: -Infinity, x: 0 };

export function useDoubleTap(onDoubleTap: () => void) {
  const lastTap = useRef(NO_TAP);
  return ({ timeStamp, clientX }: PointerEvent) => {
    const { at, x } = lastTap.current;
    const isDouble = timeStamp - at < DOUBLE_TAP_MS && Math.abs(clientX - x) < DOUBLE_TAP_PX;
    lastTap.current = isDouble ? NO_TAP : { at: timeStamp, x: clientX };
    const afterTheElementHandledThisTap = () => setTimeout(onDoubleTap);
    if (isDouble) afterTheElementHandledThisTap();
  };
}
