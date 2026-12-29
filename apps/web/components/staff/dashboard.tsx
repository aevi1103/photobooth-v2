"use client";

import { cn } from "cn";
import { ArrowLeft, Camera, RefreshCw, TriangleAlert } from "lucide-react";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Preview } from "@/components/booth/preview";
import { CameraPanel } from "@/components/staff/camera-panel";
import { CollageDialog } from "@/components/staff/collage-dialog";
import { CollagePanel } from "@/components/staff/collage-panel";
import { EventPanel } from "@/components/staff/event-panel";
import { FiltersPanel } from "@/components/staff/filters-panel";
import { ThemePanel } from "@/components/staff/theme-panel";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { BoothSettings, Choices } from "@/lib/booth-settings";
import { applyTheme } from "@/lib/theme";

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
type Photo = {
  id: string;
  created_at: string;
  kind: "guest" | "staff" | "recovered" | "collage";
  filter: string | null;
};

const time = (iso: string) =>
  new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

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

/** With collages on, guests' photos get no filtered copy of their own, so that is not worth a badge. */
function PhotoTile({
  photo,
  collages,
  onOpen,
}: {
  photo: Photo;
  collages: boolean;
  onOpen: () => void;
}) {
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
        {photo.kind === "collage" && <Badge>Collage</Badge>}
        {photo.kind === "guest" && !photo.filter && !collages && <Badge>No filtered copy</Badge>}
      </div>
      {photo.kind === "collage" && (
        <button
          type="button"
          aria-label={`Collage taken at ${time(photo.created_at)}`}
          onClick={onOpen}
          className="absolute inset-0 rounded-md outline-none focus-visible:ring-4 focus-visible:ring-ring focus-visible:ring-inset"
        />
      )}
    </li>
  );
}

/** One draft for all tabs, so one Save covers everything. */
function useSettings(onSignedOut: () => void) {
  const [saved, setSaved] = useState<BoothSettings | null>(null);
  const [draft, setDraft] = useState<BoothSettings | null>(null);
  const [choices, setChoices] = useState<Choices | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const response = await fetch("/api/staff/settings").catch(() => null);
    if (!response?.ok) return;
    const body = await response.json();
    setSaved(body.settings);
    setDraft(body.settings);
    setChoices(body.choices);
  }, []);

  /** Whether it worked. */
  async function save() {
    setSaving(true);
    const response = await fetch("/api/staff/settings", {
      method: "PUT",
      body: JSON.stringify(draft),
    }).catch(() => null);
    setSaving(false);
    if (response?.status === 401) {
      onSignedOut();
      return false;
    }
    const body = await response?.json().catch(() => null);
    if (!response?.ok) {
      setError(`Not saved. ${body?.message ?? "Try again."}`);
      return false;
    }
    setError("");
    setSaved(body);
    setDraft(body);
    return true;
  }

  return {
    draft,
    choices,
    error,
    saving,
    unsaved: JSON.stringify(draft) !== JSON.stringify(saved),
    nameless: Boolean(draft?.filters.some((filter) => !filter.name.trim())),
    load,
    save,
    edit: setDraft,
    undo() {
      setDraft(saved);
      setError("");
    },
  };
}

export function Dashboard({
  onSignedOut,
  onLeave,
}: {
  onSignedOut: () => void;
  onLeave: () => void;
}) {
  const [status, setStatus] = useState<Status | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [unreachable, setUnreachable] = useState(false);
  const [working, setWorking] = useState(false);
  const [tab, setTab] = useState("photos");
  const [opened, setOpened] = useState<string | null>(null);
  const wide = tab === "filters" || tab === "theme" || tab === "collage"; // these need the whole width
  const settings = useSettings(onSignedOut);
  const { draft, choices, load } = settings;

  const refresh = useCallback(async () => {
    try {
      const responses = await Promise.all([fetch("/api/staff/status"), fetch("/api/staff/photos")]);
      if (responses.some((response) => response.status === 401)) return onSignedOut();
      if (!responses.every((response) => response.ok)) return setUnreachable(true);
      const [newStatus, newPhotos] = await Promise.all(
        responses.map((response) => response.json()),
      );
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

  const missing = !draft;
  useEffect(() => {
    if (missing) load(); // status is a new object on every poll, so this tries again until it works
  }, [missing, status, load]);

  const theme = draft?.theme;
  useEffect(() => {
    if (theme) applyTheme(theme); // the start screen puts the saved one back
  }, [theme]);

  async function command(path: string) {
    setWorking(true);
    await fetch(path, { method: "POST" }).catch(() => null); // refresh() shows what went wrong
    await refresh();
    setWorking(false);
  }

  const newest = photos.find((photo) => photo.kind !== "collage")?.id; // for the previews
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
        <Button
          variant="secondary"
          size="touch"
          className="h-16 text-xl"
          disabled={working}
          onClick={() => command("/api/staff/reconnect")}
        >
          <RefreshCw aria-hidden />
          Reconnect camera
        </Button>
        <Button
          size="touch"
          className="h-16 text-xl"
          disabled={working}
          onClick={() => command("/api/staff/test-shot")}
        >
          <Camera aria-hidden />
          Test shot
        </Button>
        <Button variant="outline" size="touch" className="h-16 text-xl" onClick={onLeave}>
          <ArrowLeft aria-hidden />
          Back to booth
        </Button>
      </header>
      <div className={cn("grid min-h-0 gap-6", !wide && "grid-cols-[minmax(20rem,1fr)_2.4fr]")}>
        {!wide && (
          <section className="flex min-h-0 flex-col gap-4 overflow-y-auto">
            <div className="aspect-3/2 w-full shrink-0">
              <Preview />
            </div>
            {status && (
              <dl>
                <Fact name="Camera">
                  <span className={connected ? undefined : "text-destructive"}>
                    {connected ? "Connected" : "Not connected"}
                  </span>
                </Fact>
                <Fact name="Battery">
                  {status.battery === null ? "Unknown" : `${status.battery}%`}
                </Fact>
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
                <AlertTitle className="text-base">
                  Last error, {time(status.last_error.at)}
                </AlertTitle>
                <AlertDescription className="text-base">
                  {status.last_error.message}
                </AlertDescription>
              </Alert>
            )}
          </section>
        )}
        <Tabs value={tab} onValueChange={setTab} className="min-h-0 min-w-0 gap-4">
          <div className="flex items-center gap-3">
            <TabsList className="mr-auto group-data-horizontal/tabs:h-[4.5rem]">
              {["Photos", "Camera", "Filters", "Event", "Theme", "Collage"].map((name) => (
                <TabsTrigger
                  key={name}
                  value={name.toLowerCase()}
                  className="px-3 text-xl 2xl:px-6"
                >
                  {name}
                </TabsTrigger>
              ))}
            </TabsList>
            {settings.unsaved && (
              <>
                <Button
                  variant="outline"
                  size="touch"
                  className="h-16 text-xl"
                  disabled={settings.saving}
                  onClick={settings.undo}
                >
                  Undo
                </Button>
                <Button
                  size="touch"
                  className="h-16 text-xl"
                  disabled={settings.saving || settings.nameless}
                  onClick={() => settings.save().then(refresh)}
                >
                  {settings.saving ? "Saving…" : "Save"}
                </Button>
              </>
            )}
          </div>
          {settings.error && (
            <Alert variant="destructive">
              <TriangleAlert />
              <AlertTitle className="text-base">{settings.error}</AlertTitle>
            </Alert>
          )}
          <TabsContent value="photos" className="min-h-0">
            <ul
              aria-label="Newest photos"
              className="grid h-full min-h-0 grid-cols-4 grid-rows-3 gap-3"
            >
              {photos.map((photo) => (
                <PhotoTile
                  key={photo.id}
                  photo={photo}
                  collages={Boolean(draft?.collage.enabled)}
                  onOpen={() => setOpened(photo.id)}
                />
              ))}
            </ul>
          </TabsContent>
          <TabsContent value="camera" className="min-h-0 overflow-y-auto">
            {draft && choices && (
              <CameraPanel
                settings={draft}
                choices={choices}
                photoId={newest}
                onChange={settings.edit}
              />
            )}
          </TabsContent>
          <TabsContent value="filters" className="min-h-0 overflow-y-auto">
            {draft && (
              <FiltersPanel
                settings={draft}
                photoId={newest}
                saving={settings.saving}
                error={settings.error}
                onChange={settings.edit}
                onSave={settings.save}
              />
            )}
          </TabsContent>
          <TabsContent value="event" className="min-h-0 overflow-y-auto">
            {draft && (
              <EventPanel
                event={draft.event}
                onChange={(part) =>
                  settings.edit(
                    (current) => current && { ...current, event: { ...current.event, ...part } },
                  )
                }
                onSignedOut={onSignedOut}
              />
            )}
          </TabsContent>
          <TabsContent value="theme" className="min-h-0 overflow-y-auto">
            {draft && (
              <ThemePanel
                theme={draft.theme}
                event={draft.event}
                onChange={(theme) => settings.edit({ ...draft, theme })}
              />
            )}
          </TabsContent>
          <TabsContent value="collage" className="min-h-0 overflow-y-auto">
            {draft && (
              <CollagePanel
                collage={draft.collage}
                title={draft.event.title.trim()}
                font={draft.theme.heading_font}
                photoId={newest}
                onChange={(collage) => settings.edit({ ...draft, collage })}
              />
            )}
          </TabsContent>
        </Tabs>
      </div>
      {opened && <CollageDialog id={opened} onClose={() => setOpened(null)} />}
    </main>
  );
}
