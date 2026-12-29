import type { Photo } from "../types/staff";

/** The photo as the guest left it. A collage already has its filter in the original. */
export const photoPath = ({ id, kind, filter }: Photo) =>
  filter && kind !== "collage" ? `/api/staff/photos/${id}/filtered` : `/api/photos/${id}/original`;
