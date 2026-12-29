/** Runs `task` now and then every `ms`. Returns how to stop. */
export function repeat(task: () => unknown, ms: number) {
  task();
  const timer = setInterval(task, ms);
  return () => clearInterval(timer);
}
