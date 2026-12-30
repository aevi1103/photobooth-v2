import { createClient } from "@supabase/supabase-js";

/** Only for code on the server: the secret key gives full access. */
export function supabase() {
  const { SUPABASE_URL, SUPABASE_SECRET_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SECRET_KEY) {
    throw new Error("Set SUPABASE_URL and SUPABASE_SECRET_KEY. See .env.example.");
  }
  return createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const PAGE = 1000; // the most rows that Supabase returns at once

type Page<T> = PromiseLike<{ data: T[] | null; error: Error | null }>;

export async function allRows<T>(load: (from: number, to: number) => Page<T>): Promise<T[]> {
  const rows: T[] = [];
  while (true) {
    const { data, error } = await load(rows.length, rows.length + PAGE - 1);
    if (error) throw error;
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}
