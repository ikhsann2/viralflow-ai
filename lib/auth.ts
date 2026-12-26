import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { newId, one, q } from "./db";
import { randomToken, sha256 } from "./crypto";
import type { PlanId } from "./plans";

export type User = { id: string; email: string; name: string; role: "admin" | "user"; plan: PlanId; plan_until: Date | null; has_password: boolean };
const COOKIE = "vf_session";
const DAYS = 30;
export const APP_URL = () => (process.env.APP_URL || "http://localhost:3700").replace(/\/$/, "");
export const secureCookie = () => APP_URL().startsWith("https://");

export async function createSession(userId: string) {
  const token = randomToken();
  const expires = new Date(Date.now() + DAYS * 864e5);
  await q("DELETE FROM sessions WHERE expires_at < now()");
  await q("INSERT INTO sessions VALUES($1,$2,$3)", [sha256(token), userId, expires.toISOString()]);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: secureCookie(), path: "/", expires });
}
export async function destroySession() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await q("DELETE FROM sessions WHERE token_hash=$1", [sha256(t)]);
  jar.delete(COOKIE);
}
export async function currentUser(): Promise<User | null> {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  return one<User>(
    `SELECT u.id,u.email,u.name,u.role,u.plan_until,u.password_hash IS NOT NULL AS has_password,
       CASE WHEN u.plan_until > now() THEN u.plan ELSE 'free' END AS plan
     FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now()`, [sha256(t)]);
}
export async function requireUser() {
  const u = await currentUser();
  if (!u) redirect("/login");
  return u;
}
/** Akun pertama yang mendaftar menjadi pemilik aplikasi (admin). */
export async function createUser(email: string, name: string, passwordHash: string | null, googleId: string | null = null) {
  return one<{ id: string }>(
    `INSERT INTO users(id,email,name,password_hash,google_id,role)
     SELECT $1,$2,$3,$4,$5,CASE WHEN EXISTS(SELECT 1 FROM users) THEN 'user' ELSE 'admin' END
     ON CONFLICT(email) DO NOTHING RETURNING id`, [newId(), email, name, passwordHash, googleId]);
}
