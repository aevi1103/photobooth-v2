import { Checkbox } from "@/components/ui/checkbox";
import { PAGE_GROUPS, type StaffPageName } from "../constants/pages";
import { SidebarGroup } from "./sidebar-group";

type Props = {
  page: StaffPageName;
  problem: boolean;
  compact: boolean;
  onOpen: (page: StaffPageName) => void;
  onCompact: (compact: boolean) => void;
};

export function StaffSidebar({ page, problem, compact, onOpen, onCompact }: Props) {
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
            onOpen={onOpen}
          />
        ))}
      </ul>
      <label className="flex h-16 shrink-0 cursor-pointer items-center justify-between border-t border-sidebar-border px-4 text-xl font-medium">
        Compact
        <Checkbox
          className="size-8 [&_svg]:size-6!"
          checked={compact}
          onCheckedChange={onCompact}
        />
      </label>
    </nav>
  );
}
