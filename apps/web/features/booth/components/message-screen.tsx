import type { ReactNode } from "react";

export function MessageScreen({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-12 bg-background p-10 text-center">
      <h1 className="font-heading text-8xl font-bold text-balance">{title}</h1>
      {children}
    </div>
  );
}
