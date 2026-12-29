/** Calls `onIdle` after `ms` without a touch or a key. Returns how to stop. */
export function whenIdle(ms: number, onIdle: () => void) {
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
}
