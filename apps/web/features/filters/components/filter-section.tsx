import { type ReactNode, useId } from "react";

export function FilterSection({ name, children }: { name: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="grid gap-2 border-t pt-4">
      <h3 id={id} className="font-heading text-xl font-semibold">
        {name}
      </h3>
      {children}
    </section>
  );
}
