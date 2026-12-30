export type BoothEvent = {
  id: string | null;
  title: string;
  details: string;
  image: string | null;
};

export type EventDetails = Omit<BoothEvent, "id"> & { date: string };

export type ListedEvent = EventDetails & { id: string; photos: number; current: boolean };
