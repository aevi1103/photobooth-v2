import { CollagePanel } from "@/features/collage/components/collage-panel";
import { EventPanel } from "@/features/event/components/event-panel";
import { ThemePanel } from "@/features/theme/components/theme-panel";
import { cameraFor } from "@/lib/orientation";
import type { StaffPageName } from "../constants/pages";
import { useDashboardStore } from "../stores/dashboard-store";
import { useSettingsStore } from "../stores/settings-store";
import type { BoothSettings, Choices } from "../types/staff";
import { CameraPanel } from "./camera-panel";
import { CountdownPanel } from "./countdown-panel";
import { FilterSettings } from "./filter-settings";
import { OrientationPanel } from "./orientation-panel";

export type SettingsPageName = Exclude<
  StaffPageName,
  "Photos" | "Status" | "Logs" | "Audit log" | "Staff PIN"
>;

type Props = { page: SettingsPageName; draft: BoothSettings; choices: Choices };

export function SettingsPage({ page, draft, choices }: Props) {
  const { event, theme, collage, countdown, orientation } = draft;
  const edit = useSettingsStore((state) => state.edit);
  const showEvent = useSettingsStore((state) => state.showEvent);
  const photoId = useDashboardStore(
    ({ photos }) => photos.find((photo) => photo.kind !== "collage")?.id,
  );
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
          onPage={(landscape) => edit({ orientation: cameraFor(landscape, orientation) })}
        />
      );
    case "Countdown":
      return (
        <CountdownPanel countdown={countdown} onChange={(next) => edit({ countdown: next })} />
      );
    case "Filters":
      return <FilterSettings look={draft} photoId={photoId} />;
    case "Events":
      return <EventPanel onCurrent={showEvent} />;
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
