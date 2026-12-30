"use client";

import { useRouter } from "next/navigation";
import { useMountEffect } from "@/hooks/use-mount-effect";

export function StaffShortcut() {
  const router = useRouter();
  useMountEffect(() => {
    const openStaff = (event: KeyboardEvent) => {
      const pressed =
        (event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === "l";
      if (!pressed) return;
      event.preventDefault();
      router.push("/staff");
    };
    addEventListener("keydown", openStaff);
    return () => removeEventListener("keydown", openStaff);
  });
  return null;
}
