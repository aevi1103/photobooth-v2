export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

export const formatExactTime = (iso: string) => new Date(iso).toLocaleTimeString();
