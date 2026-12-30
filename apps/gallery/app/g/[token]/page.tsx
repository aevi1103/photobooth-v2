import { cookies } from "next/headers";
import { Message } from "@/features/gallery/components/message";
import { SharedPhotos } from "@/features/gallery/components/shared-photos";
import { Welcome } from "@/features/gallery/components/welcome";
import { linkState } from "@/features/gallery/lib/link-state";
import { findLink } from "@/features/gallery/services/links";
import { loadPhotos } from "@/features/gallery/services/photos";

const REFUSED = {
  gone: { title: "This link does not work", text: "It was turned off or replaced by a newer one." },
  expired: { title: "This link has expired", text: "Ask for a new one to see the photos." },
  taken: {
    title: "Already opened on another device",
    text: "This link works only in the browser that opened it first. Ask for a new one if that was not you.",
  },
};

export default async function Page({ params }: PageProps<"/g/[token]">) {
  const { token } = await params;
  const device = (await cookies()).get("device")?.value;
  const link = await findLink(token);
  const state = linkState(link, device);
  if (state === "new") return <Welcome token={token} title={link?.event?.name ?? "Your photos"} />;
  if (state === "open" && link) {
    return <SharedPhotos link={link} photos={await loadPhotos(link)} />;
  }
  const { title, text } = REFUSED[state === "open" ? "gone" : state];
  return <Message title={title}>{text}</Message>;
}
