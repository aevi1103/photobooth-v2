"use client";

import { useMountEffect } from "@/hooks/use-mount-effect";
import { watchHealth } from "../services/health";
import { useBoothStore } from "../stores/booth-store";

export function HealthWatch({ atHost }: { atHost: boolean }) {
  const onSimulated = useBoothStore((state) => state.showSimulated);
  const dispatch = useBoothStore((state) => state.dispatch);
  useMountEffect(() => watchHealth(atHost, { onSimulated, dispatch }));
  return null;
}
