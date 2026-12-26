import { q } from "./db";
import { decrypt, encrypt } from "./crypto";

/** Kunci layanan disimpan terenkripsi di database, atau diisi lewat environment variable. */
export const SETTING_ENV = {
  ai_provider: "AI_PROVIDER", gemini_key: "GEMINI_API_KEY", anthropic_key: "ANTHROPIC_API_KEY", stt_key: "STT_API_KEY",
  youtube_key: "YOUTUBE_API_KEY", midtrans_key: "MIDTRANS_SERVER_KEY", midtrans_mode: "MIDTRANS_MODE",
} as const;
export type SettingKey = keyof typeof SETTING_ENV;

export async function getSettings(): Promise<Partial<Record<SettingKey, string>>> {
  const out: Partial<Record<SettingKey, string>> = {};
  for (const [k, env] of Object.entries(SETTING_ENV)) if (process.env[env]) out[k as SettingKey] = process.env[env];
  for (const r of await q<{ key: SettingKey; value: string }>("SELECT key,value FROM settings")) {
    try { out[r.key] = decrypt(r.value); } catch { console.error(`Setelan ${r.key} tidak bisa dibuka. APP_SECRET mungkin berubah.`); }
  }
  return out;
}
export async function saveSetting(key: SettingKey, value: string) {
  if (!value) await q("DELETE FROM settings WHERE key=$1", [key]);
  else await q("INSERT INTO settings VALUES($1,$2) ON CONFLICT(key) DO UPDATE SET value=excluded.value", [key, encrypt(value)]);
}
export async function capabilities() {
  const s = await getSettings();
  const provider = s.ai_provider === "anthropic" ? "anthropic" : "gemini";
  return {
    provider: provider as "anthropic" | "gemini",
    ai: !!(provider === "anthropic" ? s.anthropic_key : s.gemini_key),
    stt: !!s.stt_key, youtube: !!s.youtube_key, payments: !!s.midtrans_key,
    google: !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET), smtp: !!process.env.SMTP_URL,
    has: { gemini_key: !!s.gemini_key, anthropic_key: !!s.anthropic_key, stt_key: !!s.stt_key, youtube_key: !!s.youtube_key, midtrans_key: !!s.midtrans_key },
    midtransMode: s.midtrans_mode === "production" ? "production" : "sandbox",
  };
}
