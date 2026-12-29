import type { BoothEvent } from "@/features/event/types/event";

export function EventText({ id, event }: { id: string; event: BoothEvent }) {
  return (
    <span
      id={id}
      className="flex min-h-0 max-w-full flex-col items-center gap-6 overflow-hidden text-center empty:hidden"
    >
      {event.title && (
        <span className="px-[0.2em] pt-[0.25em] pb-[0.15em] font-heading text-6xl font-bold text-balance break-words 2xl:text-8xl">
          {event.title}
        </span>
      )}
      {event.details && (
        <span className="line-clamp-5 shrink-0 text-2xl whitespace-pre-line break-words 2xl:text-4xl">
          {event.details}
        </span>
      )}
    </span>
  );
}
