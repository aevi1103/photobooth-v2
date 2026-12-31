import { Checkbox } from "@/components/ui/checkbox";
import { PAGE_GROUPS } from "../constants/pages";
import { hasProblem } from "../lib/has-problem";
import { useDashboardStore } from "../stores/dashboard-store";
import { SidebarGroup } from "./sidebar-group";

export function StaffSidebar() {
  const page = useDashboardStore((state) => state.page);
  const problem = useDashboardStore((state) => hasProblem(state.status, state.unreachable));
  const compact = useDashboardStore((state) => state.compact);
  const openPage = useDashboardStore((state) => state.openPage);
  const changeCompact = useDashboardStore((state) => state.changeCompact);
  return (
    <nav
      aria-label="Staff pages"
      className="flex min-h-0 flex-col rounded-xl border border-sidebar-border bg-sidebar p-2 text-sidebar-foreground"
    >
      <ul data-scrolls className="min-h-0 grow overflow-y-auto">
        {PAGE_GROUPS.map((group) => (
          <SidebarGroup
            key={group.name}
            group={group}
            page={page}
            problem={problem}
            onOpen={openPage}
          />
        ))}
      </ul>
      <label className="flex h-16 shrink-0 cursor-pointer items-center justify-between border-t border-sidebar-border px-4 text-xl font-medium">
        Compact
        <Checkbox
          className="size-8 [&_svg]:size-6!"
          checked={compact}
          onCheckedChange={changeCompact}
        />
      </label>
    </nav>
  );
}
