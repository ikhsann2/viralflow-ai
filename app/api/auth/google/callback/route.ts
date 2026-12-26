import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { APP_URL, createSession, createUser } from "@/lib/auth";
import { log, one, q } from "@/lib/db";
import { open } from "@/lib/http";
export const GET = open(async (req) => {
  const p = new URL(req.url).searchParams, jar = await cookies();
  const state = jar.get("vf_oauth")?.value; jar.delete("vf_oauth");
  const fail = () => NextResponse.redirect(`${APP_URL()}/login?error=google`);
  if (!state || p.get("state") !== state || !p.get("code")) return fail();
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", signal: AbortSignal.timeout(15_000), body: new URLSearchParams({ code: p.get("code")!, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${APP_URL()}/api/auth/google/callback`, grant_type: "authorization_code" }) });
  if (!r.ok) { console.error("Google OAuth", r.status); return fail(); }
  // ID token diterima langsung dari Google lewat TLS, jadi klaimnya bisa dibaca tanpa verifikasi tambahan.
  const c = JSON.parse(Buffer.from((await r.json()).id_token.split(".")[1], "base64url").toString());
  if (!c.email_verified) return fail();
  const email = String(c.email).toLowerCase();
  let u = await one<{ id: string }>("SELECT id FROM users WHERE google_id=$1", [c.sub]);
  if (!u) {
    u = await createUser(email, c.name || email, null, c.sub);
    // Email belum diverifikasi saat daftar manual: password dan sesi lama dihapus agar pendaftar palsu tidak ikut punya akses.
    if (!u) { u = await one<{ id: string }>("UPDATE users SET google_id=$1,password_hash=NULL WHERE email=$2 RETURNING id", [c.sub, email]); if (u) await q("DELETE FROM sessions WHERE user_id=$1", [u.id]); }
  }
  if (!u) return fail();
  await createSession(u.id); await log(u.id, "Masuk dengan Google");
  return NextResponse.redirect(`${APP_URL()}/dashboard`);
});
