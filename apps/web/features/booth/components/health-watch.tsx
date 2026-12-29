"use client";

import { useMountEffect } from "@/hooks/use-mount-effect";
import type { Event } from "../lib/booth-machine";
import { watchHealth } from "../services/health";

type Props = {
  atHost: boolean;
  onSimulated: (simulated: boolean) => void;
  dispatch: (event: Event) => void;
};

export function HealthWatch({ atHost, onSimulated, dispatch }: Props) {
  useMountEffect(() => watchHealth(atHost, { onSimulated, dispatch }));
  return null;
}
