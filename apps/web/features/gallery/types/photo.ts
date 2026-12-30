export type Photo = {
  id: string;
  created_at: string;
  kind: "guest" | "staff" | "recovered" | "collage";
  filter: string | null;
  width: number;
  height: number;
  event_id: string | null;
};
