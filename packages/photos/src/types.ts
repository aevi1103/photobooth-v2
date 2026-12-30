/** A photo with its addresses, because each app loads photos from another place. */
export type GalleryPhoto = {
  id: string;
  name: "Photo" | "Collage";
  label: string;
  width: number;
  height: number;
  thumbnail: string;
  full: string;
  /** Only if `full` is on another website: there, the browser ignores a link's download attribute. */
  download?: string;
};
