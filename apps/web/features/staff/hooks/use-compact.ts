import { useState } from "react";

const KEY = "staff-compact";

function readCompact() {
  try {
    return localStorage.getItem(KEY) === "on";
  } catch (error) {
    console.warn("compact mode:", error);
    return false;
  }
}

function rememberCompact(compact: boolean) {
  try {
    localStorage.setItem(KEY, compact ? "on" : "off");
  } catch (error) {
    console.warn("compact mode:", error);
  }
}

export function useCompact() {
  const [compact, setCompact] = useState(readCompact);

  function changeCompact(next: boolean) {
    setCompact(next);
    rememberCompact(next);
  }

  return { compact, changeCompact };
}
