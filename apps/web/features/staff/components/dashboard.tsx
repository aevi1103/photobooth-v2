"use client";

import { cn } from "cn";
import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { makesPrint } from "@/features/collage/lib/collage";
import { PageTheme } from "@/features/theme/components/page-theme";
import { useBoothStatus } from "../hooks/use-booth-status";
import { useSettings } from "../hooks/use-settings";
import { LogPanel } from "./log-panel";
import { PhotoGrid } from "./photo-grid";
import { SaveActions } from "./save-actions";
import { SettingsPanels } from "./settings-panels";
import { StaffHeader } from "./staff-header";
import { StatusPanel } from "./status-panel";

const TABS = ["Photos", "Camera", "Filters", "Event", "Theme", "Capture mode", "Logs"];
const FULL_WIDTH_TABS = ["filters", "theme", "capture mode"];

export function Dashboard({
  onSignedOut,
  onLeave,
}: {
  onSignedOut: () => void;
  onLeave: () => void;
}) {
  const booth = useBoothStatus(onSignedOut);
  const settings = useSettings(onSignedOut);
  const [tab, setTab] = useState("photos");
  const { draft, choices } = settings;
  const isFullWidth = FULL_WIDTH_TABS.includes(tab);
  const newestPhotoId = booth.photos.find((photo) => photo.kind !== "collage")?.id;

  return (
    <main className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] gap-5 overflow-hidden p-6 select-none">
      {draft && <PageTheme theme={draft.theme} />}
      <StaffHeader working={booth.working} onCommand={booth.command} onLeave={onLeave} />
      <div
        className={cn("grid min-h-0 gap-6", !isFullWidth && "grid-cols-[minmax(20rem,1fr)_2.4fr]")}
      >
        {!isFullWidth && (
          <StatusPanel
            status={booth.status}
            eventTitle={draft?.event.title}
            unreachable={booth.unreachable}
          />
        )}
        <Tabs value={tab} onValueChange={setTab} className="min-h-0 min-w-0 gap-4">
          <div className="flex items-center gap-3">
            <TabsList variant="line" className="mr-auto group-data-horizontal/tabs:h-[4.5rem]">
              {TABS.map((name) => (
                <TabsTrigger
                  key={name}
                  value={name.toLowerCase()}
                  className="px-2 text-xl 2xl:px-6"
                >
                  {name}
                </TabsTrigger>
              ))}
            </TabsList>
            {settings.unsaved && <SaveActions settings={settings} onSaved={booth.refresh} />}
          </div>
          {settings.error && <ErrorAlert>{settings.error}</ErrorAlert>}
          <TabsContent value="photos" className="min-h-0">
            <PhotoGrid
              photos={booth.photos}
              takesCollages={draft !== null && makesPrint(draft.collage)}
            />
          </TabsContent>
          <TabsContent value="logs" className="min-h-0">
            <LogPanel />
          </TabsContent>
          {draft && choices && (
            <SettingsPanels
              draft={draft}
              choices={choices}
              settings={settings}
              photoId={newestPhotoId}
              onSignedOut={onSignedOut}
            />
          )}
        </Tabs>
      </div>
    </main>
  );
}
