"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ChangePin } from "./change-pin";

export function PinPage() {
  const [changed, setChanged] = useState(false);
  return (
    <div className="flex h-full flex-col items-center gap-3">
      {changed ? (
        <>
          <p role="status" className="mt-16 text-2xl">
            The staff PIN is changed.
          </p>
          <Button
            variant="outline"
            className="h-16 px-10 text-xl"
            onClick={() => setChanged(false)}
          >
            Change it again
          </Button>
        </>
      ) : (
        <ChangePin onChanged={() => setChanged(true)} />
      )}
    </div>
  );
}
