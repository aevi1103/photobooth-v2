export type Link = {
  id: string;
  event_id: string | null;
  photo_id: string | null;
  one_time: boolean;
  expires_at: string;
  device_hash: string | null;
  event: { name: string } | null;
};

export type OnlinePhoto = {
  id: string;
  event_id: string | null;
  created_at: string;
  kind: string;
  width: number;
  height: number;
  in_gallery: boolean;
  by_hand: boolean;
};
