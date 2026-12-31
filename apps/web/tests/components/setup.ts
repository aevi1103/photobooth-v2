import "@testing-library/jest-dom/vitest";
import { act, cleanup } from "@testing-library/react";
import { afterEach, vi } from "vitest";
import { forgetSession } from "@/stores/session-store";

afterEach(() => {
  cleanup();
  forgetSession();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Tells the gallery that it is 900 pixels wide: jsdom has no layout. */
globalThis.ResizeObserver = class {
  constructor(private readonly onResize: ResizeObserverCallback) {}
  observe() {
    const entry = { contentRect: { width: 900 } } as ResizeObserverEntry;
    queueMicrotask(() => act(() => this.onResize([entry], this)));
  }
  unobserve() {}
  disconnect() {}
};
