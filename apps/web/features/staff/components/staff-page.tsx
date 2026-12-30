import type { StaffPageName } from "../constants/pages";
import type { BoothState } from "../hooks/use-booth-status";
import type { Settings } from "../hooks/use-settings";
import { LogPanel } from "./log-panel";
import { PhotoGrid } from "./photo-grid";
import { SettingsPage } from "./settings-page";
import { StatusPanel } from "./status-panel";

type Props = {
  page: StaffPageName;
  booth: BoothState;
  settings: Settings;
  onSignedOut: () => void;
};

export function StaffPage({ page, booth, settings, onSignedOut }: Props) {
  const { draft, choices } = settings;
  switch (page) {
    case "Photos":
      return <PhotoGrid photos={booth.photos} />;
    case "Status":
      return (
        <StatusPanel
          status={booth.status}
          orientation={draft?.orientation ?? "landscape"}
          eventTitle={draft?.event.title}
          unreachable={booth.unreachable}
        />
      );
    case "Logs":
      return <LogPanel />;
    default:
      if (!draft || !choices) return null;
      return (
        <SettingsPage
          page={page}
          draft={draft}
          choices={choices}
          settings={settings}
          photoId={booth.photos.find((photo) => photo.kind !== "collage")?.id}
          onSignedOut={onSignedOut}
        />
      );
  }
}
