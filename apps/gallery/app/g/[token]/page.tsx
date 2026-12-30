import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { RefusedLink } from "@/features/gallery/components/refused-link";
import { SharedPhotos } from "@/features/gallery/components/shared-photos";
import { Welcome } from "@/features/gallery/components/welcome";
import { linkState } from "@/features/gallery/lib/link-state";
import { findLink } from "@/features/gallery/services/links";
import { loadPhotos } from "@/features/gallery/services/photos";

export default async function Page({ params }: PageProps<"/g/[token]">) {
  const { token } = await params;
  const device = (await cookies()).get("device")?.value;
  const link = await findLink(token);
  if (link?.photo_id) redirect(`/p/${token}`);
  const state = linkState(link, device);
  if (state === "new") return <Welcome token={token} title={link?.event?.name ?? "Your photos"} />;
  if (state === "open" && link) {
    return <SharedPhotos link={link} photos={await loadPhotos(link)} />;
  }
  return <RefusedLink state={state} />;
}
