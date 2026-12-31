"use client";

import { type Context, type ReactNode, useState } from "react";
import type { StoreApi } from "zustand";

type Props<State> = {
  context: Context<StoreApi<State> | null>;
  create: () => StoreApi<State>;
  children: ReactNode;
};

export function StoreProvider<State>({ context: StoreContext, create, children }: Props<State>) {
  const [store] = useState(create);
  return <StoreContext value={store}>{children}</StoreContext>;
}
