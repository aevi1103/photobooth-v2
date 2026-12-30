import type { ReactNode } from "react";

export function Message({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh place-content-center p-6 text-center">
      <h1 className="font-heading text-4xl font-bold text-balance">{title}</h1>
      <div className="mt-3 max-w-sm text-lg text-balance text-muted-foreground">{children}</div>
    </main>
  );
}
