import { useState } from "react";
import { useMountEffect } from "@/hooks/use-mount-effect";

type Resource<T> = { status: "loading" | "failed"; value: null } | { status: "ready"; value: T };

export function useResource<T>(load: () => Promise<T>, release?: (value: T) => void) {
  const [resource, setResource] = useState<Resource<T>>({ status: "loading", value: null });
  useMountEffect(() => {
    let left = false;
    const loading = load();
    loading.then(
      (value) => {
        if (!left) setResource({ status: "ready", value });
      },
      (error) => {
        console.error(error);
        if (!left) setResource({ status: "failed", value: null });
      },
    );
    return () => {
      left = true;
      loading.then(release, () => {});
    };
  });
  return resource;
}
