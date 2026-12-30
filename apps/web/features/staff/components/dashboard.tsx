"use client";

import { useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { PageTheme } from "@/features/theme/components/page-theme";
import type { StaffPageName } from "../constants/pages";
import { useBoothStatus } from "../hooks/use-booth-status";
import { useCompact } from "../hooks/use-compact";
import { useSettings } from "../hooks/use-settings";
import { hasProblem } from "../lib/has-problem";
import { SaveActions } from "./save-actions";
import { StaffHeader } from "./staff-header";
import { StaffPage } from "./staff-page";
import { StaffSidebar } from "./staff-sidebar";

type Props = { onSignedOut: () => void; onLeave: () => void };

export function Dashboard({ onSignedOut, onLeave }: Props) {
  const booth = useBoothStatus(onSignedOut);
  const settings = useSettings(onSignedOut);
  const { compact, changeCompact } = useCompact();
  const [page, setPage] = useState<StaffPageName>("Photos");
  const { draft, error, unsaved } = settings;

  return (
    <main
      data-compact={compact || undefined}
      className="grid h-dvh grid-cols-[16rem_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-x-6 gap-y-5 overflow-hidden p-6 select-none"
    >
      {draft && <PageTheme theme={draft.theme} />}
      <div className="col-span-2">
        <StaffHeader working={booth.working} onCommand={booth.command} onLeave={onLeave} />
      </div>
      <StaffSidebar
        page={page}
        problem={hasProblem(booth.status, booth.unreachable)}
        compact={compact}
        onOpen={setPage}
        onCompact={changeCompact}
      />
      <section aria-label={page} className="flex min-h-0 min-w-0 flex-col gap-4">
        <div className="flex h-16 shrink-0 items-center gap-3">
          <h2 className="mr-auto text-2xl font-bold">{page}</h2>
          {unsaved && <SaveActions settings={settings} onSaved={booth.refresh} />}
        </div>
        {error && <ErrorAlert>{error}</ErrorAlert>}
        <div className="min-h-0 grow overflow-y-auto">
          <StaffPage page={page} booth={booth} settings={settings} onSignedOut={onSignedOut} />
        </div>
      </section>
    </main>
  );
}
