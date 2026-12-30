export type CloudState = "uploaded" | "waiting" | "removing";

export type Share = { event_id: string; expires_at: string; opened: boolean };

export type Sharing = {
  configured: boolean;
  online: boolean;
  error: string | null;
  shares: Share[];
  photos: Record<string, CloudState>;
};
