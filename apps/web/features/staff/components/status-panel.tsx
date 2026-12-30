import { ErrorAlert } from "@/components/error-alert";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import type { Orientation } from "@/lib/orientation";
import { formatTime } from "../lib/format-time";
import type { Status } from "../types/staff";
import { Fact } from "./fact";
import { LiveFrame } from "./live-frame";

function ServiceFact({ running }: { running: boolean }) {
  return (
    <Fact name="Camera service">
      <span className={running ? undefined : "text-destructive"}>
        {running ? "Running" : "Not answering"}
      </span>
    </Fact>
  );
}

function StatusFacts({ status, connected }: { status: Status; connected: boolean }) {
  return (
    <>
      <Fact name="Camera">
        <span className={connected ? undefined : "text-destructive"}>
          {connected ? "Connected" : "Not connected"}
        </span>
      </Fact>
      <Fact name="Battery">{status.battery === null ? "Unknown" : `${status.battery}%`}</Fact>
      <Fact name="Free storage">{(status.free_bytes / 1e9).toFixed(0)} GB</Fact>
      <Fact name="Photos">{status.photo_count}</Fact>
    </>
  );
}

export function StatusPanel({
  status,
  orientation,
  eventTitle,
  unreachable,
}: {
  status: Status | null;
  orientation: Orientation;
  eventTitle: string | undefined;
  unreachable: boolean;
}) {
  return (
    <div className="grid h-full grid-cols-[3fr_2fr] grid-rows-[minmax(0,1fr)] gap-6">
      <LiveFrame orientation={orientation} />
      <div className="flex min-h-0 flex-col gap-4 overflow-y-auto">
        <dl>
          {(status || unreachable) && <ServiceFact running={!unreachable} />}
          {eventTitle !== undefined && <Fact name="Event">{eventTitle || "No event"}</Fact>}
          {status && <StatusFacts status={status} connected={status.connected && !unreachable} />}
        </dl>
        {unreachable && <ErrorAlert>The camera service is not answering.</ErrorAlert>}
        {status?.storage_low && (
          <ErrorAlert>Storage is almost full. New photos are refused.</ErrorAlert>
        )}
        {status?.warnings.map((warning) => (
          <ErrorAlert key={warning}>{warning}</ErrorAlert>
        ))}
        {status?.last_error && (
          <Alert>
            <AlertTitle className="text-base">
              Last error, {formatTime(status.last_error.at)}
            </AlertTitle>
            <AlertDescription className="text-base">{status.last_error.message}</AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}
