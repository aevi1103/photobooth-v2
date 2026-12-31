"use client";

import { ErrorAlert } from "@/components/error-alert";
import { PageTheme } from "@/features/theme/components/page-theme";
import { useMountEffect } from "@/hooks/use-mount-effect";
import { useDashboardStore } from "../stores/dashboard-store";
import { isUnsaved, useSettingsStore } from "../stores/settings-store";
import { SaveActions } from "./save-actions";
import { StaffHeader } from "./staff-header";
import { StaffPage } from "./staff-page";
import { StaffSidebar } from "./staff-sidebar";

export function Dashboard({ onLeave }: { onLeave: () => void }) {
  const page = useDashboardStore((state) => state.page);
  const compact = useDashboardStore((state) => state.compact);
  const theme = useSettingsStore((state) => state.draft?.theme);
  const error = useSettingsStore((state) => state.error);
  const unsaved = useSettingsStore(isUnsaved);
  useMountEffect(useDashboardStore((state) => state.watch));
  useMountEffect(useSettingsStore((state) => state.loadOnce));

  return (
    <main
      data-compact={compact || undefined}
      className="grid h-dvh grid-cols-[16rem_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-x-6 gap-y-5 overflow-hidden p-6 select-none"
    >
      {theme && <PageTheme theme={theme} />}
      <div className="col-span-2">
        <StaffHeader onLeave={onLeave} />
      </div>
      <StaffSidebar />
      <section aria-label={page} className="flex min-h-0 min-w-0 flex-col gap-4">
        <div className="flex h-16 shrink-0 items-center gap-3">
          <h2 className="mr-auto text-2xl font-bold">{page}</h2>
          {unsaved && <SaveActions />}
        </div>
        {error && <ErrorAlert>{error}</ErrorAlert>}
        <div className="min-h-0 grow overflow-y-auto">
          <StaffPage />
        </div>
      </section>
    </main>
  );
}
