import { type Context, use } from "react";
import { type StoreApi, useStore } from "zustand";

export function useScopedStore<State, Part>(
  context: Context<StoreApi<State> | null>,
  select: (state: State) => Part,
) {
  const store = use(context);
  if (!store) throw new Error("Show this component inside the StoreProvider of its store.");
  return useStore(store, select);
}
