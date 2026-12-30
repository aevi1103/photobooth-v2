import { Button } from "@photobooth/photos/button";
import { openLink } from "../services/open-link";
import { Message } from "./message";

export function Welcome({ token, title }: { token: string; title: string }) {
  return (
    <Message title={title}>
      Your photos are ready. Once opened, this link works only in this browser, so use the device
      that you want to keep.
      <form action={openLink.bind(null, token)}>
        <Button type="submit" className="mt-6 h-16 w-full text-xl">
          Open gallery
        </Button>
      </form>
    </Message>
  );
}
