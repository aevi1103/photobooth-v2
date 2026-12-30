"use client";

import { Button } from "@photobooth/photos/button";
import { Message } from "@/features/gallery/components/message";

export default function ErrorPage() {
  return (
    <Message title="The photos did not load">
      Please try again in a moment.
      <Button className="mt-6 h-14 w-full text-lg" onClick={() => location.reload()}>
        Try again
      </Button>
    </Message>
  );
}
