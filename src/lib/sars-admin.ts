import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/**
 * Server-only helpers for /admin: the login check, the session cookie, and the
 * lead list. Nothing here is imported by a client component.
 *
 * Everything is set in the environment (see .env.example). With any of the
 * login values missing, /admin stays locked and says it is not set up.
 */

export const ADMIN_COOKIE = "bx_admin";
export const SESSION_SECONDS = 60 * 60 * 8;

const ADMIN_EMAIL = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.ADMIN_SESSION_SECRET;
const SUPABASE_URL = process.env.SARS_SUPABASE_URL?.trim().replace(/\/$/, "");
const SUPABASE_KEY = process.env.SARS_SUPABASE_ANON_KEY?.trim();
const DB_KEY = process.env.SARS_ADMIN_DB_KEY?.trim();

export function adminConfigured(): boolean {
  return Boolean(ADMIN_EMAIL && ADMIN_PASSWORD && SESSION_SECRET);
}

/** Compares hashes, so the length of the real value never shows in the timing. */
function safeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}

export function checkCredentials(email: string, password: string): boolean {
  if (!adminConfigured()) return false;
  // Both checks always run, so a wrong email and a wrong password take the same time.
  const emailOk = safeEqual(email.trim().toLowerCase(), ADMIN_EMAIL as string);
  const passwordOk = safeEqual(password, ADMIN_PASSWORD as string);
  return emailOk && passwordOk;
}

function sign(payload: string): string {
  return createHmac("sha256", SESSION_SECRET as string).update(payload).digest("hex");
}

/** "<expiry unix seconds>.<signature>". Signed, so it cannot be edited or made up. */
export function createSessionToken(): string {
  const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
  return `${expires}.${sign(expires)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token || !adminConfigured()) return false;
  const [expires, signature] = token.split(".");
  if (!expires || !signature) return false;
  if (!/^\d+$/.test(expires) || Number(expires) < Date.now() / 1000) return false;
  return safeEqual(signature, sign(expires));
}

/* Failed logins: a speed bump per instance, not a guarantee. */
const MAX_FAILURES = 5;
const LOCKOUT_MS = 15 * 60_000;
const failures = new Map<string, number[]>();

function recent(ip: string): number[] {
  const now = Date.now();
  const list = (failures.get(ip) ?? []).filter((t) => now - t < LOCKOUT_MS);
  if (list.length) failures.set(ip, list);
  else failures.delete(ip);
  return list;
}

export const isLockedOut = (ip: string): boolean => recent(ip).length >= MAX_FAILURES;
export const recordFailure = (ip: string): void => {
  failures.set(ip, [...recent(ip), Date.now()]);
};
export const clearFailures = (ip: string): void => {
  failures.delete(ip);
};

export interface AdminLead {
  id: string;
  created_at: string;
  updated_at: string;
  status: "partial" | "submitted";
  last_step: number;
  situation: string | null;
  business_name: string | null;
  staff: string | null;
  need: string | null;
  timing: string | null;
  area: string | null;
  first_name: string | null;
  whatsapp: string | null;
  email: string | null;
  qualified: boolean | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  crm_synced: boolean;
}

export type LeadsResult = { ok: true; leads: AdminLead[] } | { ok: false; error: string };

/** The newest leads, through sars_leads_admin_list (see supabase/sars-leads.sql). */
export async function fetchLeads(limit = 300): Promise<LeadsResult> {
  if (!SUPABASE_URL || !SUPABASE_KEY || !DB_KEY) {
    return {
      ok: false,
      error: "SARS_SUPABASE_URL, SARS_SUPABASE_ANON_KEY and SARS_ADMIN_DB_KEY must all be set.",
    };
  }
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/sars_leads_admin_list`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ p_key: DB_KEY, p_limit: limit }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        ok: false,
        error:
          res.status === 404
            ? "The database function is missing. Run supabase/sars-leads.sql in the CRM's Supabase project."
            : `The database answered ${res.status}. If you just changed SARS_ADMIN_DB_KEY, run supabase/sars-leads.sql again.`,
      };
    }
    return { ok: true, leads: (await res.json()) as AdminLead[] };
  } catch {
    return { ok: false, error: "Could not reach the database. Try again in a moment." };
  }
}
