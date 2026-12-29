import type { ReactNode } from "react";
import { TabsContent } from "@/components/ui/tabs";
import { CollagePanel } from "@/features/collage/components/collage-panel";
import { EventPanel } from "@/features/event/components/event-panel";
import { FiltersPanel } from "@/features/filters/components/filters-panel";
import { ThemePanel } from "@/features/theme/components/theme-panel";
import type { Settings } from "../hooks/use-settings";
import type { BoothSettings, Choices } from "../types/staff";
import { CameraPanel } from "./camera-panel";

function Panel({ tab, children }: { tab: string; children: ReactNode }) {
  return (
    <TabsContent value={tab} className="min-h-0 overflow-y-auto">
      {children}
    </TabsContent>
  );
}

type Props = {
  draft: BoothSettings;
  choices: Choices;
  settings: Settings;
  photoId: string | undefined;
  onSignedOut: () => void;
};

export function SettingsPanels({ draft, choices, settings, photoId, onSignedOut }: Props) {
  const { event, theme, collage } = draft;
  const { edit, editEvent, save, saving, error } = settings;
  return (
    <>
      <Panel tab="camera">
        <CameraPanel settings={draft} choices={choices} photoId={photoId} onChange={edit} />
      </Panel>
      <Panel tab="filters">
        <FiltersPanel
          look={draft}
          photoId={photoId}
          saving={saving}
          error={error}
          onChange={edit}
          onSave={save}
        />
      </Panel>
      <Panel tab="event">
        <EventPanel event={event} onChange={editEvent} onSignedOut={onSignedOut} />
      </Panel>
      <Panel tab="theme">
        <ThemePanel
          theme={theme}
          title={event.title}
          details={event.details}
          onChange={(next) => edit({ theme: next })}
        />
      </Panel>
      <Panel tab="collage">
        <CollagePanel
          collage={collage}
          title={event.title.trim()}
          font={theme.heading_font}
          photoId={photoId}
          onChange={(next) => edit({ collage: next })}
          onSignedOut={onSignedOut}
        />
      </Panel>
    </>
  );
}
