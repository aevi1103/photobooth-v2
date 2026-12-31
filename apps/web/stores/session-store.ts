import { create } from "zustand";

type Session = { access: "unknown" | "signed-in" | "signed-out" };

export const useSessionStore = create<Session>(() => ({ access: "unknown" }));

export const markSignedIn = () => useSessionStore.setState({ access: "signed-in" });
export const markSignedOut = () => useSessionStore.setState({ access: "signed-out" });
export const forgetSession = () => useSessionStore.setState({ access: "unknown" });
