/**
 * Minimal Supabase (PostgREST) client over fetch — no SDK, server-side only.
 * Enabled when SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are set.
 */
const URL_ = process.env.SUPABASE_URL?.replace(/\/$/, "");
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const supabaseEnabled = Boolean(URL_ && KEY);

function headers(extra: Record<string, string> = {}) {
  return {
    apikey: KEY!,
    Authorization: `Bearer ${KEY}`,
    "Content-Type": "application/json",
    ...extra,
  };
}

export async function sbSelect<T>(table: string, query: string): Promise<T[]> {
  const res = await fetch(`${URL_}/rest/v1/${table}?${query}`, { headers: headers(), cache: "no-store" });
  if (!res.ok) throw new Error(`Supabase select ${table}: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function sbUpsert<T>(table: string, rows: T | T[], onConflict?: string): Promise<void> {
  const q = onConflict ? `?on_conflict=${onConflict}` : "";
  const res = await fetch(`${URL_}/rest/v1/${table}${q}`, {
    method: "POST",
    headers: headers({ Prefer: "resolution=merge-duplicates,return=minimal" }),
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`Supabase upsert ${table}: ${res.status} ${await res.text()}`);
}

export async function sbRpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`Supabase rpc ${fn}: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function sbDelete(table: string, query: string): Promise<void> {
  const res = await fetch(`${URL_}/rest/v1/${table}?${query}`, { method: "DELETE", headers: headers() });
  if (!res.ok) throw new Error(`Supabase delete ${table}: ${res.status} ${await res.text()}`);
}
