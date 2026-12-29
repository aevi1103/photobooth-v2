"use client";

import { ArrowLeft, Camera, RefreshCw, TriangleAlert } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Preview } from "@/components/booth/preview";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const POLL_MS = 3_000;

type Status = {
  connected: boolean;
  model: string;
  battery: number | null;
  warnings: string[];
  free_bytes: number;
  storage_low: boolean;
  photo_count: number;
  last_error: { message: string; at: string } | null;
};
type Photo = { id: string; created_at: string; kind: "guest" | "staff" | "recovered"; filter: string | null };

const time = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

function Fact({ name, children }: { name: string; children: ReactNode }) {
  const id = `fact-${name.replace(" ", "-")}`;
  return (
    <div className="flex justify-between gap-4 border-b py-2 text-xl last:border-0">
      <dt id={id} className="text-muted-foreground">
        {name}
      </dt>
      <dd aria-labelledby={id} className="font-medium">
        {children}
      </dd>
    </div>
  );
}

function PhotoTile({ photo }: { photo: Photo }) {
  return (
    <li className="relative min-h-0 overflow-hidden rounded-md bg-card">
      {/* The filter is in the address so the picture updates once a filtered copy is saved. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/api/staff/photos/${photo.id}/thumbnail?${photo.filter ?? ""}`}
        alt={`Photo taken at ${time(photo.created_at)}`}
        className="size-full object-cover"
      />
      <div className="absolute inset-x-2 bottom-2 flex flex-wrap gap-1">
        <Badge variant="secondary">{time(photo.created_at)}</Badge>
        {photo.kind === "staff" && <Badge>Staff</Badge>}
        {photo.kind === "recovered" && <Badge>Recovered</Badge>}
        {photo.kind === "guest" && !photo.filter && <Badge>No filtered copy</Badge>}
      </div>
    </li>
  );
}

export function Dashboard({ onSignedOut, onLeave }: { onSignedOut: () => void; onLeave: () => void }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [unreachable, setUnreachable] = useState(false);
  const [working, setWorking] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const responses = await Promise.all([fetch("/api/staff/status"), fetch("/api/staff/photos")]);
      if (responses.some((response) => response.status === 401)) return onSignedOut();
      if (!responses.every((response) => response.ok)) return setUnreachable(true);
      const [newStatus, newPhotos] = await Promise.all(responses.map((response) => response.json()));
      setStatus(newStatus);
      setPhotos(newPhotos);
      setUnreachable(false);
    } catch {
      setUnreachable(true);
    }
  }, [onSignedOut]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state changes only after the server answers
    refresh();
    const timer = setInterval(refresh, POLL_MS);
    return () => clearInterval(timer);
  }, [refresh]);

  async function command(path: string) {
    setWorking(true);
    await fetch(path, { method: "POST" }).catch(() => null); // refresh() shows what went wrong
    await refresh();
    setWorking(false);
  }

  const connected = Boolean(status?.connected) && !unreachable;
  const problems = [
    unreachable && "The camera service is not answering.",
    status?.storage_low && "Storage is almost full. New photos are refused.",
    ...(status?.warnings ?? []),
  ].filter(Boolean);

  return (
    <main className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] gap-5 overflow-hidden p-6 select-none">
      <header className="flex items-center gap-4">
        <h1 className="mr-auto font-heading text-4xl font-bold">Staff</h1>
        <Button variant="secondary" size="touch" className="h-16 text-xl" disabled={working} onClick={() => command("/api/staff/reconnect")}>
          <RefreshCw aria-hidden />
          Reconnect camera
        </Button>
        <Button size="touch" className="h-16 text-xl" disabled={working} onClick={() => command("/api/staff/test-shot")}>
          <Camera aria-hidden />
          Test shot
        </Button>
        <Button variant="outline" size="touch" className="h-16 text-xl" onClick={onLeave}>
          <ArrowLeft aria-hidden />
          Back to booth
        </Button>
      </header>
      <div className="grid min-h-0 grid-cols-[minmax(20rem,1fr)_2.4fr] gap-6">
        <section className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          <div className="aspect-3/2 w-full shrink-0">
            <Preview />
          </div>
          {status && (
            <dl>
              <Fact name="Camera">
                <span className={connected ? undefined : "text-destructive"}>{connected ? "Connected" : "Not connected"}</span>
              </Fact>
              <Fact name="Battery">{status.battery === null ? "Unknown" : `${status.battery}%`}</Fact>
              <Fact name="Free storage">{(status.free_bytes / 1e9).toFixed(0)} GB</Fact>
              <Fact name="Photos">{status.photo_count}</Fact>
            </dl>
          )}
          {problems.map((problem) => (
            <Alert key={String(problem)} variant="destructive">
              <TriangleAlert />
              <AlertTitle className="text-base">{problem}</AlertTitle>
            </Alert>
          ))}
          {status?.last_error && (
            <Alert>
              <AlertTitle className="text-base">Last error, {time(status.last_error.at)}</AlertTitle>
              <AlertDescription className="text-base">{status.last_error.message}</AlertDescription>
            </Alert>
          )}
        </section>
        <ul aria-label="Newest photos" className="grid min-h-0 grid-cols-4 grid-rows-3 gap-3">
          {photos.map((photo) => (
            <PhotoTile key={photo.id} photo={photo} />
          ))}
        </ul>
      </div>
    </main>
  );
}
