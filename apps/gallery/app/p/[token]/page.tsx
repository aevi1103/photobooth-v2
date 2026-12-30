import { connection } from "next/server";
import { PhotoPage } from "@/features/gallery/components/photo-page";
import { RefusedLink } from "@/features/gallery/components/refused-link";
import { linkState } from "@/features/gallery/lib/link-state";
import { findLink, startClock } from "@/features/gallery/services/links";
import { loadPhotos } from "@/features/gallery/services/photos";

export default async function Page({ params }: PageProps<"/p/[token]">) {
  await connection();
  const { token } = await params;
  await startClock(token);
  const link = await findLink(token);
  if (!link?.photo_id) return <RefusedLink state="gone" />;
  const state = linkState(link, undefined);
  if (state !== "open") return <RefusedLink state={state} />;
  const [photo] = await loadPhotos(link);
  return <PhotoPage photo={photo} expiresAt={link.expires_at} />;
}
