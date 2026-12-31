const KEY = "staff-compact";

export function readCompact() {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch (error) {
    console.warn("compact mode:", error);
    return false;
  }
}

export function rememberCompact(compact: boolean) {
  try {
    localStorage.setItem(KEY, compact ? "on" : "off");
  } catch (error) {
    console.warn("compact mode:", error);
  }
}
