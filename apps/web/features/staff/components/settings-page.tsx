import { CollagePanel } from "@/features/collage/components/collage-panel";
import { EventPanel } from "@/features/event/components/event-panel";
import { FiltersPanel } from "@/features/filters/components/filters-panel";
import { ThemePanel } from "@/features/theme/components/theme-panel";
import type { StaffPageName } from "../constants/pages";
import type { Settings } from "../hooks/use-settings";
import type { BoothSettings, Choices } from "../types/staff";
import { CameraPanel } from "./camera-panel";
import { CountdownPanel } from "./countdown-panel";
import { OrientationPanel } from "./orientation-panel";

export type SettingsPageName = Exclude<StaffPageName, "Photos" | "Status" | "Logs">;

type Props = {
  page: SettingsPageName;
  draft: BoothSettings;
  choices: Choices;
  settings: Settings;
  photoId: string | undefined;
  onSignedOut: () => void;
};

export function SettingsPage({ page, draft, choices, settings, photoId, onSignedOut }: Props) {
  const { event, theme, collage, countdown, orientation } = draft;
  const { edit, showEvent, save, saving, error } = settings;
  switch (page) {
    case "Exposure":
      return <CameraPanel settings={draft} choices={choices} photoId={photoId} onChange={edit} />;
    case "Orientation":
      return (
        <OrientationPanel
          orientation={orientation}
          onChange={(next) => edit({ orientation: next })}
        />
      );
    case "Capture mode":
      return (
        <CollagePanel
          collage={collage}
          title={event.title.trim()}
          font={theme.heading_font}
          photoId={photoId}
          orientation={orientation}
          onChange={(next) => edit({ collage: next })}
          onSignedOut={onSignedOut}
        />
      );
    case "Countdown":
      return (
        <CountdownPanel countdown={countdown} onChange={(next) => edit({ countdown: next })} />
      );
    case "Filters":
      return (
        <FiltersPanel
          look={draft}
          photoId={photoId}
          saving={saving}
          error={error}
          onChange={edit}
          onSave={save}
        />
      );
    case "Events":
      return <EventPanel onCurrent={showEvent} onSignedOut={onSignedOut} />;
    case "Theme":
      return (
        <ThemePanel
          theme={theme}
          title={event.title}
          details={event.details}
          onChange={(next) => edit({ theme: next })}
        />
      );
  }
}
