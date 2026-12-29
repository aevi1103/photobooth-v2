"use client";

import { cn } from "cn";
import { useServiceLog } from "../hooks/use-service-log";
import { formatExactTime, formatTime } from "../lib/format-time";

export function LogPanel() {
  const log = useServiceLog();
  if (!log) return <p className="text-xl text-muted-foreground">Loading the log…</p>;

  return (
    <div className="grid h-full grid-rows-[auto_minmax(0,1fr)] gap-3">
      <p className="text-xl text-muted-foreground">Running since {formatTime(log.started_at)}</p>
      <div role="log" data-scrolls className="min-h-0 overflow-y-auto rounded-md border px-4">
        <ol>
          {log.entries.map(({ at, level, message }) => (
            <li
              key={`${at} ${message}`}
              className="grid grid-cols-[8rem_6rem_minmax(0,1fr)] gap-3 border-b py-3 text-lg last:border-0"
            >
              <time dateTime={at} className="text-muted-foreground tabular-nums">
                {formatExactTime(at)}
              </time>
              <span className={cn(level === "info" ? "text-muted-foreground" : "text-destructive")}>
                {level}
              </span>
              <span className="break-words">{message}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
