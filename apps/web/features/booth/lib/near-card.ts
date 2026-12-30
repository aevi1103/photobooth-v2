const AHEAD = 3;

/** The carousel shows cards ahead, and fades in the one behind when a guest goes back. The list has no end. */
export function isNearCard(index: number, current: number, count: number) {
  const ahead = (index - current + count) % count;
  return ahead <= AHEAD || ahead === count - 1;
}
