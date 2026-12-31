import type { Photo } from "@/features/gallery/types/photo";
import type { AuditEntry, BoothSettings, Choices, ServiceLog, Status } from "../types/staff";

export const SIGNED_OUT = "signed-out";

type Sent = { method: "POST" | "PUT"; body?: string };

const request = (path: string, init?: Sent) => fetch(`/api/staff/${path}`, init).catch(() => null);

/** Null if the camera service is not answering. */
export async function loadBooth(): Promise<
  { status: Status; photos: Photo[] } | typeof SIGNED_OUT | null
> {
  const responses = await Promise.all([request("status"), request("photos")]);
  if (responses.some((response) => response?.status === 401)) return SIGNED_OUT;
  if (!responses.every((response) => response?.ok)) return null;
  const [status, photos] = await Promise.all(
    responses.map((response) => response?.json().catch(() => null)),
  );
  return status && photos ? { status, photos } : null;
}

export async function loadLog(): Promise<ServiceLog | null> {
  const response = await request("logs");
  return response?.ok ? response.json().catch(() => null) : null;
}

export async function loadAudit(): Promise<AuditEntry[] | null> {
  const response = await request("audit");
  return response?.ok ? response.json().catch(() => null) : null;
}

export async function loadSettings(): Promise<{
  settings: BoothSettings;
  choices: Choices;
} | null> {
  const response = await request("settings");
  return response?.ok ? response.json() : null;
}

export async function saveSettings(
  draft: BoothSettings,
): Promise<{ settings: BoothSettings } | { error: string } | typeof SIGNED_OUT> {
  const response = await request("settings", { method: "PUT", body: JSON.stringify(draft) });
  if (response?.status === 401) return SIGNED_OUT;
  const body = await response?.json().catch(() => null);
  if (!response?.ok) return { error: `Not saved. ${body?.message ?? "Try again."}` };
  return { settings: body };
}

export type Command = "reconnect" | "test-shot";

/** The next loadBooth() shows what went wrong. */
export const sendCommand = (command: Command) => request(command, { method: "POST" });

export type PinRefused = { ok: false; error: string; lockedSeconds: number };

async function pinRefused(response: Response | null): Promise<PinRefused> {
  const body = await response?.json().catch(() => null);
  if (!body) {
    return { ok: false, error: "The booth is not answering. Try again.", lockedSeconds: 0 };
  }
  const lockedSeconds = body.retryAfter ?? 0;
  return { ok: false, error: lockedSeconds ? "" : (body.message ?? "Wrong PIN"), lockedSeconds };
}

/** With `mustChange`, staff are not signed in until they have changed the PIN from .env. */
export async function signIn(pin: string): Promise<{ ok: true; mustChange: boolean } | PinRefused> {
  const response = await request("login", { method: "POST", body: JSON.stringify({ pin }) });
  if (response?.ok) return { ok: true, mustChange: response.status !== 204 };
  return pinRefused(response);
}

/** Also signs in. */
export async function changePin(current: string, pin: string): Promise<{ ok: true } | PinRefused> {
  const response = await request("pin", { method: "PUT", body: JSON.stringify({ current, pin }) });
  return response?.ok ? { ok: true } : pinRefused(response);
}
