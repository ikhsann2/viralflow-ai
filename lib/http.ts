import { NextResponse } from "next/server";
import { z } from "zod";
import { currentUser, type User } from "./auth";

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

const hits = new Map<string, { n: number; reset: number }>();
export function rateLimit(key: string, max: number, seconds: number) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset < now) { hits.set(key, { n: 1, reset: now + seconds * 1000 }); return; }
  if (++h.n > max) throw new ApiError(429, "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.");
}
export const clientIp = (req: Request) => (req.headers.get("x-forwarded-for") || "lokal").split(",")[0].trim();

function sameOrigin(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin) return true; // Bukan browser; cookie SameSite=Lax tetap berlaku.
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try { return new URL(origin).host === host; } catch { return false; }
}
type Ctx = { params: Promise<any> };
function guard(fn: (req: Request, ctx: Ctx) => Promise<unknown>, checkOrigin = true) {
  return async (req: Request, ctx: Ctx) => {
    try {
      if (checkOrigin && req.method !== "GET" && !sameOrigin(req)) throw new ApiError(403, "Asal permintaan tidak dikenali.");
      const r = await fn(req, ctx);
      return r instanceof Response ? r : NextResponse.json(r ?? { ok: true });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof z.ZodError) return NextResponse.json({ error: e.issues[0]?.message || "Data tidak valid." }, { status: 400 });
      if (e instanceof SyntaxError) return NextResponse.json({ error: "Format permintaan tidak valid." }, { status: 400 });
      console.error(e);
      return NextResponse.json({ error: "Terjadi kesalahan di server. Coba lagi." }, { status: 500 });
    }
  };
}
export const open = (fn: (req: Request, ctx: Ctx) => Promise<unknown>) => guard(fn);
export const webhook = (fn: (req: Request, ctx: Ctx) => Promise<unknown>) => guard(fn, false);
export const authed = (fn: (user: User, req: Request, params: any) => Promise<unknown>) =>
  guard(async (req, ctx) => {
    const user = await currentUser();
    if (!user) throw new ApiError(401, "Sesi berakhir. Masuk lagi untuk melanjutkan.");
    if (req.method !== "GET") rateLimit(`u:${user.id}`, 90, 60);
    return fn(user, req, await ctx.params);
  });
