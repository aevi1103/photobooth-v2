"use client";

import { ErrorAlert } from "@/components/error-alert";
import { useResource } from "@/hooks/use-resource";
import { formatDateTime } from "../lib/format-time";
import { loadAudit } from "../services/staff-api";

export function AuditPanel() {
  const { status, value: entries } = useResource(loadAudit);
  if (status === "loading")
    return <p className="text-xl text-muted-foreground">Loading the log…</p>;
  if (!entries) return <ErrorAlert>The audit log cannot be read. Try again.</ErrorAlert>;
  if (!entries.length) return <p className="text-xl text-muted-foreground">Nothing yet</p>;

  return (
    <div role="log" data-scrolls className="h-full overflow-y-auto rounded-md border px-4">
      <ol>
        {entries.map(({ id, at, action, details }) => (
          <li
            key={id}
            className="grid grid-cols-[16rem_minmax(0,1fr)] gap-3 border-b py-3 text-lg last:border-0"
          >
            <time dateTime={at} className="text-muted-foreground tabular-nums">
              {formatDateTime(at)}
            </time>
            <div className="min-w-0 break-words">
              <p>{action}</p>
              <p className="whitespace-pre-line text-base text-muted-foreground">
                {details.join("\n")}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
