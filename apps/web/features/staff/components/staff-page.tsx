import { useDashboardStore } from "../stores/dashboard-store";
import { useSettingsStore } from "../stores/settings-store";
import { AuditPanel } from "./audit-panel";
import { LogPanel } from "./log-panel";
import { PhotoGrid } from "./photo-grid";
import { PinPage } from "./pin-page";
import { SettingsPage } from "./settings-page";
import { StatusPanel } from "./status-panel";

export function StaffPage() {
  const page = useDashboardStore((state) => state.page);
  const photos = useDashboardStore((state) => state.photos);
  const draft = useSettingsStore((state) => state.draft);
  const choices = useSettingsStore((state) => state.choices);
  switch (page) {
    case "Photos":
      return <PhotoGrid photos={photos} />;
    case "Status":
      return <StatusPanel />;
    case "Logs":
      return <LogPanel />;
    case "Audit log":
      return <AuditPanel />;
    case "Staff PIN":
      return <PinPage />;
    default:
      return draft && choices && <SettingsPage page={page} draft={draft} choices={choices} />;
  }
}
