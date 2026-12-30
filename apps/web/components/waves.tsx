import { PatternWaves } from "@/components/ui/pattern-waves";

export function Waves({ paused = false }: { paused?: boolean }) {
  return (
    <PatternWaves
      color="#a3a3a3"
      backgroundColor="transparent"
      opacity={0.35}
      shine={0.3}
      fade="none"
      interactive={false}
      paused={paused}
    />
  );
}
