"use client";

import { EventPhotoScreen } from "@/features/event/components/event-photo-screen";
import { useResource } from "@/hooks/use-resource";
import { loadGuestLink } from "../services/booth-api";
import { GuestCode } from "./guest-code";
import { MessageScreen } from "./message-screen";
import { NextGuestTimer } from "./next-guest-timer";

const THANKS_SECONDS = 5;
const SCAN_SECONDS = 30;

type Props = { id: string | null; image: string | null; onDone: () => void };

export function DoneScreen({ id, image, onDone }: Props) {
  const { value: url } = useResource(async () => (id ? loadGuestLink(id) : null));
  const code = url && <GuestCode url={url} onDone={onDone} />;
  return (
    <>
      <EventPhotoScreen
        image={image}
        fallback={<MessageScreen title="Thank you!">{code}</MessageScreen>}
      >
        <h1 className="font-heading text-6xl font-bold text-balance 2xl:text-8xl">Thank you!</h1>
        {code}
      </EventPhotoScreen>
      <NextGuestTimer key={url} from={url ? SCAN_SECONDS : THANKS_SECONDS} onDone={onDone} />
    </>
  );
}
