"use client";

import { useMountEffect } from "@/hooks/use-mount-effect";
import { applyTheme } from "../lib/theme";
import type { Theme } from "../types/theme";

function ApplyTheme({ theme }: { theme: Theme }) {
  useMountEffect(() => applyTheme(theme));
  return null;
}

export function PageTheme({ theme }: { theme: Theme }) {
  return <ApplyTheme key={JSON.stringify(theme)} theme={theme} />;
}
