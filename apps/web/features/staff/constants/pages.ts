export const PAGE_GROUPS = [
  { name: "Booth", pages: ["Photos", "Status", "Logs", "Audit log", "Staff PIN"] },
  { name: "Camera", pages: ["Exposure", "Orientation"] },
  { name: "Guests", pages: ["Capture mode", "Countdown", "Filters"] },
  { name: "Event", pages: ["Events", "Theme"] },
] as const;

export type PageGroup = (typeof PAGE_GROUPS)[number];
export type StaffPageName = PageGroup["pages"][number];

export const PROBLEM_PAGE: StaffPageName = "Status";
