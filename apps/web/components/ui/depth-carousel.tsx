"use client";

/*
Depth Carousel from React Bits, https://reactbits.dev/components/depth-carousel
Copyright (c) 2026 David Haz. MIT + Commons Clause: use it in an app, do not sell or share the component by itself.
https://github.com/DavidHDev/react-bits/blob/main/LICENSE.md
Changed for the booth: slides hold any content, cards also fit the height, a swipe moves one slide, and it takes the focus when it appears.
*/

import gsap from "gsap";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export interface DepthCarouselProps {
  items: { id: string; content: ReactNode }[];
  label: string;
  defaultIndex?: number;
  cardWidth?: number;
  cardHeight?: number;
  radius?: number;
  tint?: string;
  depth?: number;
  spread?: number;
  tilt?: number;
  perspective?: number;
  visibleCards?: number;
  falloff?: number;
  blur?: number;
  duration?: number;
  ease?: string;
  loop?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  onChange?: (index: number) => void;
  className?: string;
}

interface DragState {
  x: number;
  startPos: number;
  /** The slide it started on: a swipe goes at most one further. */
  home: number;
  lastX: number;
  lastT: number;
  v: number;
  moved: boolean;
  id: number;
}

const SWIPE_PART = 0.2; // how much of a step counts as a swipe
const BUTTON =
  "absolute top-1/2 z-[3000] grid size-16 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-white/20 bg-[rgba(18,20,26,0.55)] text-white backdrop-blur-md transition-[background,border-color,transform] duration-200 hover:border-white/40 hover:bg-[rgba(28,31,40,0.85)] active:scale-95";

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), max);
const wrap = (v: number, n: number) => ((v % n) + n) % n;

export function DepthCarousel({
  items,
  label,
  defaultIndex = 0,
  cardWidth = 300,
  cardHeight = 380,
  radius = 18,
  tint = "#05060a",
  depth = 220,
  spread = 90,
  tilt = 22,
  perspective = 1400,
  visibleCards = 4,
  falloff = 0.2,
  blur = 6,
  duration = 700,
  ease = "power3.out",
  loop = true,
  previousLabel = "Previous slide",
  nextLabel = "Next slide",
  onChange,
  className = "",
}: DepthCarouselProps) {
  const count = items.length;
  const rootRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const overlayRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const posRef = useRef(defaultIndex);
  const focusRef = useRef(defaultIndex);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const scaleRef = useRef(1);
  const dragRef = useRef<DragState | null>(null);
  const wheelTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [active, setActive] = useState(defaultIndex);

  const cfg = {
    count,
    depth,
    spread,
    tilt,
    visibleCards,
    falloff,
    blur,
    duration,
    ease,
    loop,
    cardWidth,
    cardHeight,
    onChange,
  };
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  /** From one position to another, the short way around. */
  const distance = useCallback((from: number, to: number) => {
    const { count: n, loop } = cfgRef.current;
    if (!loop || n < 2) return to - from;
    const d = wrap(to - from, n);
    return d > n / 2 ? d - n : d;
  }, []);

  const layout = useCallback(
    (pos: number) => {
      const cfg = cfgRef.current;
      for (let i = 0; i < cfg.count; i++) {
        const el = cardRefs.current[i];
        if (!el) continue;
        const d = distance(pos, i);
        const back = Math.max(0, d);
        const tx = cfg.spread * d;
        const tz = -cfg.depth * d;
        const ry = cfg.tilt * clamp(d, 0, 1);
        const opacity = d < 0 ? Math.max(0, 1 + d) : clamp((cfg.visibleCards + 0.5 - d) * 2, 0, 1);
        const brightness = Math.max(0.15, 1 - back * cfg.falloff);
        const blurPx = Math.min(cfg.blur, (back / Math.max(1, cfg.visibleCards)) * cfg.blur);

        el.style.transform = `translate(-50%, -50%) scale(${scaleRef.current}) translateX(${tx.toFixed(2)}px) translateZ(${tz.toFixed(2)}px) rotateY(${ry.toFixed(3)}deg)`;
        el.style.opacity = opacity.toFixed(3);
        el.style.filter =
          back > 0 ? `brightness(${brightness.toFixed(3)}) blur(${blurPx.toFixed(2)}px)` : "none";
        el.style.zIndex = String(Math.round(2000 - d * 20));
        el.style.pointerEvents = d > -0.05 && opacity > 0 ? "auto" : "none"; // a tap never brings back the slide that leaves

        const overlay = overlayRefs.current[i];
        if (overlay) overlay.style.opacity = clamp(back * cfg.falloff * 1.25, 0, 0.86).toFixed(3);
      }
    },
    [distance],
  );

  const setFocus = useCallback(
    (rawIndex: number) => {
      const cfg = cfgRef.current;
      const n = cfg.count;
      if (!n) return;
      const index = cfg.loop ? wrap(rawIndex, n) : clamp(rawIndex, 0, n - 1);
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const proxy = { p: posRef.current };
      tweenRef.current?.kill();
      tweenRef.current = gsap.to(proxy, {
        p: posRef.current + distance(posRef.current, index),
        duration: still ? 0 : cfg.duration / 1000,
        ease: cfg.ease,
        onUpdate: () => {
          posRef.current = proxy.p;
          layout(proxy.p);
        },
        onComplete: () => {
          posRef.current = index;
          layout(index);
        },
      });
      if (index === focusRef.current) return;
      focusRef.current = index;
      setActive(index);
      cfg.onChange?.(index);
    },
    [distance, layout],
  );

  const navigateBy = (step: number) => setFocus(focusRef.current + step);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a change of these moves the cards
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const fit = () => {
      const { clientWidth, clientHeight } = root;
      const needed = cardWidth + Math.abs(spread) * 2 + 120;
      scaleRef.current = clamp(Math.min(clientWidth / needed, clientHeight / cardHeight), 0.2, 1);
      layout(posRef.current);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(root);
    return () => observer.disconnect();
  }, [layout, depth, spread, tilt, visibleCards, falloff, blur, cardWidth, cardHeight, count]);

  // The arrow keys work at once, without a touch or click first.
  useEffect(() => rootRef.current?.focus({ preventScroll: true }), []);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const cfg = cfgRef.current;
      if (cfg.count < 2) return;
      e.preventDefault();
      tweenRef.current?.kill();
      const raw = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      const delta = e.deltaMode === 1 ? raw * 24 : raw;
      posRef.current += clamp(delta / (cfg.cardWidth * 0.9), -0.6, 0.6);
      layout(posRef.current);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      wheelTimerRef.current = setTimeout(() => setFocus(Math.round(posRef.current)), 130);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      if (wheelTimerRef.current) clearTimeout(wheelTimerRef.current);
      tweenRef.current?.kill();
    };
  }, [layout, setFocus]);

  const stepPx = () => Math.max(cardWidth * 0.55 * scaleRef.current, 40);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (count < 2 || !e.isPrimary) return;
    tweenRef.current?.kill();
    const startPos = posRef.current;
    dragRef.current = {
      x: e.clientX,
      startPos,
      home: startPos + distance(startPos, focusRef.current),
      lastX: e.clientX,
      lastT: performance.now(),
      v: 0,
      moved: false,
      id: e.pointerId,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag?.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 4) {
      drag.moved = true;
      rootRef.current?.setPointerCapture(drag.id);
    }
    if (!drag.moved) return;
    const now = performance.now();
    drag.v = (e.clientX - drag.lastX) / Math.max(now - drag.lastT, 1);
    drag.lastX = e.clientX;
    drag.lastT = now;
    posRef.current = clamp(drag.startPos - dx / stepPx(), drag.home - 1, drag.home + 1);
    layout(posRef.current);
  };

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (drag?.id !== e.pointerId) return;
    dragRef.current = null;
    const swiped = drag.moved ? posRef.current - (drag.v * 180) / stepPx() - drag.home : 0;
    navigateBy(Math.abs(swiped) > SWIPE_PART ? Math.sign(swiped) : 0);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    navigateBy(step);
  };

  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for forms
    <div
      ref={rootRef}
      className={`relative flex h-full w-full cursor-grab touch-pan-y select-none items-center justify-center outline-none [perspective-origin:50%_50%] active:cursor-grabbing focus-visible:rounded-xl focus-visible:outline-2 focus-visible:outline-ring focus-visible:[outline-offset:4px] ${className}`.trim()}
      style={{ perspective: `${perspective}px` }}
      role="group"
      aria-roledescription="carousel"
      aria-label={label}
      // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrow keys work here
      tabIndex={0}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onKeyDown={onKeyDown}
    >
      <div className="absolute inset-0 [transform-style:preserve-3d]">
        {items.map(({ id, content }, i) => (
          // biome-ignore lint/a11y/useSemanticElements: a fieldset is for forms
          <div
            key={id}
            role="group"
            className="absolute top-1/2 left-1/2 cursor-pointer overflow-hidden bg-[#0b0d12] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.65),0_8px_20px_-10px_rgba(0,0,0,0.5)] [transform-origin:center] [will-change:transform,opacity,filter]"
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            style={{ width: cardWidth, height: cardHeight, borderRadius: radius }}
            aria-roledescription="slide"
            aria-label={`${i + 1} of ${count}`}
            aria-hidden={active !== i}
            onClick={() => setFocus(i)}
          >
            {content}
            <span
              className="pointer-events-none absolute inset-0 opacity-0 mix-blend-multiply"
              ref={(el) => {
                overlayRefs.current[i] = el;
              }}
              style={{ background: tint }}
            />
          </div>
        ))}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            className={`${BUTTON} left-4`}
            aria-label={previousLabel}
            onClick={() => navigateBy(-1)}
          >
            <ChevronLeft aria-hidden className="size-8" />
          </button>
          <button
            type="button"
            className={`${BUTTON} right-4`}
            aria-label={nextLabel}
            onClick={() => navigateBy(1)}
          >
            <ChevronRight aria-hidden className="size-8" />
          </button>
        </>
      )}
    </div>
  );
}
