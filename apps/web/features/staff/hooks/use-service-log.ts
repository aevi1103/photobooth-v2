import { useState } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { repeat } from "@/lib/repeat";
import { loadLog } from "../services/staff-api";
import type { ServiceLog } from "../types/staff";

const POLL_MS = 3_000;

export function useServiceLog() {
  const [log, setLog] = useState<ServiceLog | null>(null);
  useMountEffect(() =>
    repeat(async () => {
      const loaded = await loadLog();
      if (loaded) setLog(loaded);
    }, POLL_MS),
  );
  return log;
}
