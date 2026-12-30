import { supabase } from "@/lib/supabase";
import { hash, isToken } from "../lib/secrets";
import type { Link } from "../types/link";

export async function findLink(token: string): Promise<Link | null> {
  if (!isToken(token)) return null;
  const { data, error } = await supabase()
    .from("links")
    .select("id,event_id,photo_id,one_time,expires_at,device_hash,event:events(name)")
    .eq("token_hash", hash(token))
    .maybeSingle<Link>();
  if (error) throw error;
  return data;
}

/** Gives a new link to this device. One update, so only one of two devices can get it. */
export async function claimLink(token: string, device: string): Promise<{ expires: Date } | null> {
  if (!isToken(token)) return null;
  const now = new Date().toISOString();
  const { data, error } = await supabase()
    .from("links")
    .update({ device_hash: hash(device), opened_at: now })
    .eq("token_hash", hash(token))
    .eq("one_time", true)
    .is("device_hash", null)
    .gt("expires_at", now)
    .select("expires_at");
  if (error) throw error;
  return data.length ? { expires: new Date(data[0].expires_at) } : null;
}
