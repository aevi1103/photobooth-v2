import type { Status } from "../types/staff";

export function hasProblem(status: Status | null, unreachable: boolean) {
  if (unreachable) return true;
  if (!status) return false;
  return !status.connected || status.storage_low || status.warnings.length > 0;
}
