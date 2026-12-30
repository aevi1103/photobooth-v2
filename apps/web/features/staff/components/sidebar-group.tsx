import { CalendarDays, Camera, ChevronDown, Store, TriangleAlert, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type PageGroup, PROBLEM_PAGE, type StaffPageName } from "../constants/pages";

const ICONS = { Booth: Store, Camera, Guests: Users, Event: CalendarDays };
const ROW = "h-16 w-full justify-start gap-3 rounded-lg px-4 text-xl [&_svg]:size-6!";

function ProblemMark() {
  return (
    <>
      <TriangleAlert aria-hidden className="text-destructive" />
      <span className="sr-only">has a problem</span>
    </>
  );
}

type Props = {
  group: PageGroup;
  page: StaffPageName;
  problem: boolean;
  onOpen: (page: StaffPageName) => void;
};

export function SidebarGroup({ group, page, problem, onOpen }: Props) {
  const pages: readonly StaffPageName[] = group.pages;
  const open = pages.includes(page);
  const Icon = ICONS[group.name];
  return (
    <li>
      <Button
        variant="ghost"
        className={ROW}
        aria-expanded={open}
        onClick={() => !open && onOpen(pages[0])}
      >
        <Icon aria-hidden />
        {group.name}
        {problem && pages.includes(PROBLEM_PAGE) && <ProblemMark />}
        <ChevronDown
          aria-hidden
          className={open ? "ml-auto" : "ml-auto -rotate-90 text-muted-foreground"}
        />
      </Button>
      {open && (
        <ul className="ml-6 border-l border-sidebar-border pl-2">
          {pages.map((name) => (
            <li key={name}>
              <Button
                variant={name === page ? "secondary" : "ghost"}
                className={ROW}
                aria-current={name === page ? "page" : undefined}
                onClick={() => onOpen(name)}
              >
                {name}
                {problem && name === PROBLEM_PAGE && <ProblemMark />}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
